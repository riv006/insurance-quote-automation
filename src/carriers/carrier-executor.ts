import { Page } from 'playwright';
import { CarrierConfig } from '../types/carrier-config.js';
import { QuoteRequest, flattenClientData } from '../types/client-data.js';
import { CarrierQuote } from '../types/quote-result.js';
import { credentialStore } from '../credentials/index.js';
import {
  browserManager,
  navigateToUrl,
  performLogin,
  processMultiPageFlow,
  submitForm,
  captureScreenshot,
  captureErrorScreenshot,
  getScreenshotUrl,
} from '../browser/index.js';
import { loadCarrierConfig } from './config-loader.js';
import { extractQuoteResults } from './result-extractor.js';
import { LoginError, NavigationError, toQuoteError } from '../utils/errors.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('carrier-executor');

/**
 * Execute the full quote flow for a single carrier
 */
export async function executeCarrierQuote(
  carrier: string,
  request: QuoteRequest
): Promise<CarrierQuote> {
  const startTime = Date.now();
  let page: Page | null = null;
  let config: CarrierConfig | null = null;

  try {
    // Load carrier config
    config = await loadCarrierConfig(carrier);
    logger.info({ carrier, portalUrl: config.portalUrl }, 'Starting carrier quote execution');

    // Create browser page
    page = await browserManager.createPage(carrier);

    // Navigate to portal
    await navigateToUrl(page, config.portalUrl, carrier);

    // Perform login if required
    if (config.loginRequired) {
      const credentials = credentialStore.getCredentials(carrier);
      if (!credentials) {
        throw new LoginError(carrier, 'No credentials available');
      }
      await performLogin(page, config, credentials.username, credentials.password, carrier);
    }

    // Flatten client data for form filling
    const flatData = flattenClientData(request);

    // Process form pages
    await processMultiPageFlow(page, config, flatData, carrier);

    // Submit the form
    await submitForm(page, config, carrier);

    // Extract results
    const results = await extractQuoteResults(page, config, carrier);

    // Capture success screenshot
    const screenshotPath = await captureScreenshot(page, carrier, request.request_id, 'result');

    const duration = Date.now() - startTime;
    logger.info({ carrier, duration, hasQuote: !!results.premium }, 'Carrier quote completed');

    return {
      carrier,
      carrier_display_name: config.carrierDisplayName,
      status: 'success',
      quote_reference: results.quote_reference,
      premium: results.premium,
      coverage_details: results.coverage_details,
      screenshot_url: getScreenshotUrl(screenshotPath),
      raw_data: results.raw_data,
      duration_ms: duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error({ carrier, duration, error }, 'Carrier quote failed');

    // Capture error screenshot if possible
    let screenshotUrl: string | undefined;
    if (page) {
      const errorType = error instanceof Error ? error.name : 'unknown';
      const screenshotPath = await captureErrorScreenshot(page, carrier, request.request_id, errorType);
      if (screenshotPath) {
        screenshotUrl = getScreenshotUrl(screenshotPath);
      }
    }

    const quoteError = toQuoteError(error, carrier);

    return {
      carrier,
      carrier_display_name: config?.carrierDisplayName || carrier,
      status: 'failed',
      error: quoteError.message,
      screenshot_url: screenshotUrl,
      duration_ms: duration,
    };
  } finally {
    // Always close browser context
    await browserManager.closeContext(carrier);
  }
}

/**
 * Execute quotes for multiple carriers in parallel
 */
export async function executeMultipleCarriers(
  carriers: string[],
  request: QuoteRequest,
  timeoutMs: number = 120000
): Promise<CarrierQuote[]> {
  const promises = carriers.map(carrier => {
    return Promise.race([
      executeCarrierQuote(carrier, request),
      new Promise<CarrierQuote>((_, reject) =>
        setTimeout(
          () => reject(new Error(`Carrier ${carrier} timed out after ${timeoutMs}ms`)),
          timeoutMs
        )
      ),
    ]).catch(error => {
      logger.error({ carrier, error }, 'Carrier execution failed');
      return {
        carrier,
        carrier_display_name: carrier,
        status: 'failed' as const,
        error: error instanceof Error ? error.message : String(error),
        duration_ms: timeoutMs,
      };
    });
  });

  return Promise.all(promises);
}
