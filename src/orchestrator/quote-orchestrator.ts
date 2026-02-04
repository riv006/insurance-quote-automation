import { QuoteRequest } from '../types/client-data.js';
import { QuoteResponse, CarrierQuote, QuoteError } from '../types/quote-result.js';
import { credentialStore } from '../credentials/index.js';
import { executeCarrierQuote } from '../carriers/index.js';
import { sendWebhookAsync } from '../webhook/index.js';
import { jobStore } from './job-store.js';
import { toQuoteError, TimeoutError } from '../utils/errors.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('quote-orchestrator');

const CARRIER_TIMEOUT = parseInt(process.env.CARRIER_TIMEOUT || '120000', 10);

/**
 * Process a single carrier with timeout
 */
async function processCarrierWithTimeout(
  carrier: string,
  request: QuoteRequest,
  timeoutMs: number
): Promise<CarrierQuote> {
  jobStore.updateCarrierStatus(request.request_id, carrier, 'processing');

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new TimeoutError(carrier, `Carrier processing timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([
      executeCarrierQuote(carrier, request),
      timeoutPromise,
    ]);

    const status = result.status === 'success' ? 'completed' : 'failed';
    jobStore.updateCarrierStatus(request.request_id, carrier, status);

    return result;
  } catch (error) {
    jobStore.updateCarrierStatus(request.request_id, carrier, 'failed');
    throw error;
  }
}

/**
 * Determine overall response status based on carrier results
 */
function determineOverallStatus(quotes: CarrierQuote[]): 'completed' | 'partial' | 'failed' {
  const successCount = quotes.filter(q => q.status === 'success').length;
  const totalCount = quotes.length;

  if (successCount === totalCount) {
    return 'completed';
  }
  if (successCount > 0) {
    return 'partial';
  }
  return 'failed';
}

/**
 * Process a quote request, executing all carriers in parallel
 */
export async function processQuoteRequest(request: QuoteRequest): Promise<QuoteResponse> {
  const startTime = Date.now();
  const { request_id, carriers, callback_url, credentials } = request;

  logger.info({ requestId: request_id, carriers, callback_url }, 'Processing quote request');

  // Set up credentials for this request
  if (credentials) {
    credentialStore.setRequestCredentials(credentials);
  }

  // Create job tracking
  jobStore.createJob(request_id, carriers);
  jobStore.startProcessing(request_id);

  const quotes: CarrierQuote[] = [];
  const errors: QuoteError[] = [];

  try {
    // Process all carriers in parallel with Promise.allSettled
    const results = await Promise.allSettled(
      carriers.map(carrier =>
        processCarrierWithTimeout(carrier, request, CARRIER_TIMEOUT)
      )
    );

    // Collect results
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const carrier = carriers[i];

      if (result.status === 'fulfilled') {
        quotes.push(result.value);
        if (result.value.status === 'failed' && result.value.error) {
          errors.push({
            carrier,
            error_type: 'unknown',
            message: result.value.error,
          });
        }
      } else {
        const error = result.reason;
        const quoteError = toQuoteError(error, carrier);
        errors.push(quoteError);

        // Add a failed quote entry
        quotes.push({
          carrier,
          carrier_display_name: carrier,
          status: 'failed',
          error: quoteError.message,
          duration_ms: CARRIER_TIMEOUT,
        });
      }
    }

    const totalDuration = Date.now() - startTime;
    const status = determineOverallStatus(quotes);

    const response: QuoteResponse = {
      request_id,
      status,
      completed_at: new Date().toISOString(),
      quotes,
      errors,
      total_duration_ms: totalDuration,
    };

    // Complete the job
    jobStore.completeJob(request_id, response);

    logger.info({
      requestId: request_id,
      status,
      successCount: quotes.filter(q => q.status === 'success').length,
      failedCount: quotes.filter(q => q.status === 'failed').length,
      totalDuration,
    }, 'Quote request completed');

    // Send webhook (fire-and-forget)
    sendWebhookAsync(callback_url, response);

    return response;
  } catch (error) {
    logger.error({ requestId: request_id, error }, 'Quote request failed unexpectedly');

    const totalDuration = Date.now() - startTime;
    const response: QuoteResponse = {
      request_id,
      status: 'failed',
      completed_at: new Date().toISOString(),
      quotes,
      errors: [
        ...errors,
        {
          carrier: 'orchestrator',
          error_type: 'unknown',
          message: error instanceof Error ? error.message : String(error),
        },
      ],
      total_duration_ms: totalDuration,
    };

    jobStore.completeJob(request_id, response);

    // Still try to send webhook
    sendWebhookAsync(callback_url, response);

    return response;
  } finally {
    // Clean up request credentials
    credentialStore.clearRequestCredentials();
  }
}

/**
 * Process a quote request asynchronously (non-blocking)
 */
export function processQuoteRequestAsync(request: QuoteRequest): void {
  processQuoteRequest(request).catch(error => {
    logger.error({ requestId: request.request_id, error }, 'Async quote processing failed');
  });
}

/**
 * Get the status of a quote request
 */
export function getQuoteStatus(requestId: string) {
  return jobStore.getJob(requestId);
}
