import { QuoteResponse } from '../types/quote-result.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('webhook-client');

interface WebhookOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  backoffMultiplier?: number;
  timeoutMs?: number;
}

const DEFAULT_OPTIONS: Required<WebhookOptions> = {
  maxRetries: 3,
  initialDelayMs: 1000,
  backoffMultiplier: 2,
  timeoutMs: 30000,
};

/**
 * Sleep for a given number of milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if an error is retryable
 */
function isRetryable(status: number | null, error?: unknown): boolean {
  // Network errors are retryable
  if (error && !status) {
    return true;
  }

  // 5xx errors are retryable
  if (status && status >= 500 && status < 600) {
    return true;
  }

  // 4xx errors are not retryable
  if (status && status >= 400 && status < 500) {
    return false;
  }

  return false;
}

/**
 * Send webhook with exponential backoff retry
 */
export async function sendWebhook(
  callbackUrl: string,
  response: QuoteResponse,
  options: WebhookOptions = {}
): Promise<boolean> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: unknown;
  let delay = opts.initialDelayMs;

  for (let attempt = 1; attempt <= opts.maxRetries; attempt++) {
    try {
      logger.info({
        requestId: response.request_id,
        callbackUrl,
        attempt,
        maxRetries: opts.maxRetries,
      }, 'Sending webhook');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), opts.timeoutMs);

      const httpResponse = await fetch(callbackUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': response.request_id,
        },
        body: JSON.stringify(response),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (httpResponse.ok) {
        logger.info({
          requestId: response.request_id,
          status: httpResponse.status,
          attempt,
        }, 'Webhook sent successfully');
        return true;
      }

      const status = httpResponse.status;

      if (!isRetryable(status)) {
        logger.error({
          requestId: response.request_id,
          status,
          statusText: httpResponse.statusText,
        }, 'Webhook failed with non-retryable error');
        return false;
      }

      logger.warn({
        requestId: response.request_id,
        status,
        attempt,
        nextDelayMs: delay,
      }, 'Webhook failed, will retry');

      lastError = new Error(`HTTP ${status}: ${httpResponse.statusText}`);
    } catch (error) {
      lastError = error;

      if (error instanceof Error && error.name === 'AbortError') {
        logger.warn({
          requestId: response.request_id,
          attempt,
          timeoutMs: opts.timeoutMs,
        }, 'Webhook request timed out');
      } else if (!isRetryable(null, error)) {
        logger.error({
          requestId: response.request_id,
          error,
        }, 'Webhook failed with non-retryable error');
        return false;
      } else {
        logger.warn({
          requestId: response.request_id,
          error,
          attempt,
          nextDelayMs: delay,
        }, 'Webhook failed with network error, will retry');
      }
    }

    // Wait before next retry (unless this was the last attempt)
    if (attempt < opts.maxRetries) {
      await sleep(delay);
      delay *= opts.backoffMultiplier;
    }
  }

  logger.error({
    requestId: response.request_id,
    attempts: opts.maxRetries,
    lastError,
  }, 'Webhook failed after all retries');

  return false;
}

/**
 * Send webhook without waiting for result (fire-and-forget)
 */
export function sendWebhookAsync(
  callbackUrl: string,
  response: QuoteResponse,
  options: WebhookOptions = {}
): void {
  sendWebhook(callbackUrl, response, options).catch(error => {
    logger.error({
      requestId: response.request_id,
      callbackUrl,
      error,
    }, 'Async webhook failed');
  });
}
