import { Page } from 'playwright';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('screenshot-capture');

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || './screenshots';

/**
 * Ensure screenshot directory exists
 */
async function ensureScreenshotDir(): Promise<void> {
  await mkdir(SCREENSHOT_DIR, { recursive: true });
}

/**
 * Generate screenshot filename
 */
function generateFilename(carrier: string, requestId: string, suffix?: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const parts = [carrier, requestId, timestamp];
  if (suffix) {
    parts.push(suffix);
  }
  return `${parts.join('_')}.png`;
}

/**
 * Capture full page screenshot
 */
export async function captureScreenshot(
  page: Page,
  carrier: string,
  requestId: string,
  suffix?: string
): Promise<string> {
  await ensureScreenshotDir();

  const filename = generateFilename(carrier, requestId, suffix);
  const filepath = join(SCREENSHOT_DIR, filename);

  try {
    await page.screenshot({
      path: filepath,
      fullPage: true,
    });

    logger.info({ carrier, requestId, filepath }, 'Screenshot captured');
    return filepath;
  } catch (error) {
    logger.error({ carrier, requestId, error }, 'Failed to capture screenshot');
    throw error;
  }
}

/**
 * Capture screenshot of specific element
 */
export async function captureElementScreenshot(
  page: Page,
  selector: string,
  carrier: string,
  requestId: string,
  suffix?: string
): Promise<string | null> {
  await ensureScreenshotDir();

  const filename = generateFilename(carrier, requestId, suffix || 'element');
  const filepath = join(SCREENSHOT_DIR, filename);

  try {
    const element = page.locator(selector);
    const count = await element.count();

    if (count === 0) {
      logger.warn({ carrier, selector }, 'Element not found for screenshot');
      return null;
    }

    await element.first().screenshot({
      path: filepath,
    });

    logger.info({ carrier, requestId, filepath, selector }, 'Element screenshot captured');
    return filepath;
  } catch (error) {
    logger.error({ carrier, selector, error }, 'Failed to capture element screenshot');
    return null;
  }
}

/**
 * Capture screenshot on error
 */
export async function captureErrorScreenshot(
  page: Page,
  carrier: string,
  requestId: string,
  errorType: string
): Promise<string | null> {
  try {
    return await captureScreenshot(page, carrier, requestId, `error_${errorType}`);
  } catch {
    logger.warn({ carrier, requestId }, 'Could not capture error screenshot');
    return null;
  }
}

/**
 * Get screenshot URL path (relative to server)
 */
export function getScreenshotUrl(filepath: string): string {
  // Convert filesystem path to URL path
  const filename = filepath.split('/').pop() || filepath.split('\\').pop() || filepath;
  return `/screenshots/${filename}`;
}

/**
 * Get absolute screenshot directory path
 */
export function getScreenshotDir(): string {
  return SCREENSHOT_DIR;
}
