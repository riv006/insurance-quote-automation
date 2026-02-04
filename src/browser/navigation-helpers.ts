import { Page } from 'playwright';
import { ActionMapping, CarrierConfig, NavigationPage } from '../types/carrier-config.js';
import { FlattenedClientData } from '../types/client-data.js';
import { NavigationError, TimeoutError, SelectorError } from '../utils/errors.js';
import { createChildLogger } from '../utils/logger.js';
import { fillFormFields } from './form-automation.js';

const logger = createChildLogger('navigation-helpers');

const NAVIGATION_TIMEOUT = parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10);

/**
 * Navigate to a URL and wait for load
 */
export async function navigateToUrl(page: Page, url: string, carrier: string): Promise<void> {
  logger.info({ carrier, url }, 'Navigating to URL');

  try {
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: NAVIGATION_TIMEOUT,
    });
    logger.debug({ carrier, url }, 'Navigation complete');
  } catch (error) {
    throw new NavigationError(carrier, `Failed to navigate to ${url}`, {
      url,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Wait for a selector to appear
 */
export async function waitForSelector(
  page: Page,
  selector: string,
  carrier: string,
  timeout: number = NAVIGATION_TIMEOUT
): Promise<void> {
  try {
    await page.waitForSelector(selector, { timeout });
    logger.debug({ carrier, selector }, 'Selector found');
  } catch (error) {
    throw new TimeoutError(carrier, `Timeout waiting for selector: ${selector}`, {
      selector,
      timeout,
    });
  }
}

/**
 * Wait for navigation to complete
 */
export async function waitForNavigation(
  page: Page,
  carrier: string,
  options?: { urlPattern?: string | RegExp; timeout?: number }
): Promise<void> {
  const timeout = options?.timeout || NAVIGATION_TIMEOUT;

  try {
    if (options?.urlPattern) {
      await page.waitForURL(options.urlPattern, { timeout });
    } else {
      await page.waitForLoadState('domcontentloaded', { timeout });
    }
    logger.debug({ carrier }, 'Navigation complete');
  } catch (error) {
    throw new NavigationError(carrier, 'Navigation timeout', {
      urlPattern: options?.urlPattern?.toString(),
      timeout,
    });
  }
}

/**
 * Click an element using selector with fallbacks
 */
export async function clickElement(
  page: Page,
  action: ActionMapping,
  carrier: string
): Promise<void> {
  const selectors = [action.selector, ...(action.selectorFallbacks || [])];

  // Wait for element if specified
  if (action.waitFor) {
    await waitForSelector(page, action.waitFor, carrier);
  }

  for (const selector of selectors) {
    try {
      const locator = page.locator(selector);
      const count = await locator.count();
      if (count > 0) {
        await locator.first().click();
        logger.debug({ carrier, selector }, 'Clicked element');

        // Apply delay after clicking if specified
        if (action.delayAfter) {
          await page.waitForTimeout(action.delayAfter);
        }
        return;
      }
    } catch (error) {
      logger.debug({ carrier, selector, error }, 'Click failed');
    }
  }

  throw new SelectorError(carrier, action.selector, {
    fallbacks: action.selectorFallbacks,
  });
}

/**
 * Perform login flow
 */
export async function performLogin(
  page: Page,
  config: CarrierConfig,
  username: string,
  password: string,
  carrier: string
): Promise<void> {
  if (!config.login) {
    throw new NavigationError(carrier, 'Login config not found');
  }

  logger.info({ carrier }, 'Performing login');

  // Fill username
  await waitForSelector(page, config.login.usernameSelector, carrier);
  await page.fill(config.login.usernameSelector, username);

  // Fill password
  await page.fill(config.login.passwordSelector, password);

  // Submit
  await page.click(config.login.submitSelector);

  // Wait for success indicator
  try {
    await waitForSelector(page, config.login.successIndicator, carrier);
    logger.info({ carrier }, 'Login successful');
  } catch (error) {
    throw new NavigationError(carrier, 'Login failed - success indicator not found', {
      successIndicator: config.login.successIndicator,
    });
  }
}

/**
 * Process a multi-page form flow
 */
export async function processMultiPageFlow(
  page: Page,
  config: CarrierConfig,
  data: FlattenedClientData,
  carrier: string
): Promise<void> {
  if (!config.navigation?.pages) {
    // Single page form - fill all fields at once
    await fillFormFields(page, config.mappings, data, Object.keys(config.mappings), carrier);
    return;
  }

  for (const navigationPage of config.navigation.pages) {
    logger.info({ carrier, page: navigationPage.name }, 'Processing page');

    // Wait for page indicator if specified
    if (navigationPage.indicator) {
      await waitForSelector(page, navigationPage.indicator, carrier);
    }

    // Fill fields for this page
    if (navigationPage.fields.length > 0) {
      await fillFormFields(page, config.mappings, data, navigationPage.fields, carrier);
    }

    // Click submit action to go to next page
    if (navigationPage.submitAction && config.actions[navigationPage.submitAction as keyof typeof config.actions]) {
      const action = config.actions[navigationPage.submitAction as keyof typeof config.actions];
      if (action) {
        await clickElement(page, action, carrier);
        // Wait for navigation
        await waitForNavigation(page, carrier);
      }
    }
  }
}

/**
 * Submit the form
 */
export async function submitForm(page: Page, config: CarrierConfig, carrier: string): Promise<void> {
  logger.info({ carrier }, 'Submitting form');

  // Click calculate quote button if present
  if (config.actions.calculateQuote) {
    await clickElement(page, config.actions.calculateQuote, carrier);
    await waitForNavigation(page, carrier);
  }

  // Click submit button
  await clickElement(page, config.actions.submit, carrier);

  // Wait for result page
  await clickElement(page, config.actions.quoteResult, carrier);

  logger.info({ carrier }, 'Form submitted successfully');
}

/**
 * Check if current page matches expected URL pattern
 */
export function isOnPage(page: Page, urlPattern: string | RegExp): boolean {
  const url = page.url();
  if (typeof urlPattern === 'string') {
    return url.includes(urlPattern);
  }
  return urlPattern.test(url);
}

/**
 * Scroll element into view
 */
export async function scrollIntoView(page: Page, selector: string): Promise<void> {
  await page.locator(selector).scrollIntoViewIfNeeded();
}

/**
 * Wait for page to be idle (no network activity)
 */
export async function waitForIdle(page: Page, timeout: number = 5000): Promise<void> {
  try {
    await page.waitForLoadState('networkidle', { timeout });
  } catch {
    // Ignore timeout - just continue
  }
}
