import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('browser-manager');

/**
 * Singleton browser manager for Playwright browser lifecycle.
 * Manages a single browser instance with isolated contexts per carrier.
 */
class BrowserManager {
  private browser: Browser | null = null;
  private contexts: Map<string, BrowserContext> = new Map();

  /**
   * Get or launch the browser instance
   */
  async getBrowser(): Promise<Browser> {
    if (!this.browser || !this.browser.isConnected()) {
      const headless = process.env.HEADLESS !== 'false';
      logger.info({ headless }, 'Launching browser');

      this.browser = await chromium.launch({
        headless,
        args: [
          '--disable-dev-shm-usage',
          '--no-sandbox',
          '--disable-setuid-sandbox',
        ],
      });
    }
    return this.browser;
  }

  /**
   * Create an isolated browser context for a carrier.
   * Each carrier gets its own context with separate cookies/storage.
   */
  async createContext(carrier: string): Promise<BrowserContext> {
    const browser = await this.getBrowser();

    // Close existing context for this carrier if any
    await this.closeContext(carrier);

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'en-AU',
      timezoneId: 'Australia/Sydney',
    });

    this.contexts.set(carrier, context);
    logger.debug({ carrier }, 'Created browser context');

    return context;
  }

  /**
   * Get existing context for a carrier
   */
  getContext(carrier: string): BrowserContext | undefined {
    return this.contexts.get(carrier);
  }

  /**
   * Create a new page within a carrier's context
   */
  async createPage(carrier: string): Promise<Page> {
    let context = this.contexts.get(carrier);
    if (!context) {
      context = await this.createContext(carrier);
    }

    const page = await context.newPage();
    logger.debug({ carrier }, 'Created new page');

    return page;
  }

  /**
   * Close a carrier's browser context
   */
  async closeContext(carrier: string): Promise<void> {
    const context = this.contexts.get(carrier);
    if (context) {
      try {
        await context.close();
        this.contexts.delete(carrier);
        logger.debug({ carrier }, 'Closed browser context');
      } catch (error) {
        logger.warn({ carrier, error }, 'Error closing context');
      }
    }
  }

  /**
   * Close all contexts and the browser
   */
  async closeAll(): Promise<void> {
    logger.info('Closing all browser resources');

    // Close all contexts
    for (const carrier of this.contexts.keys()) {
      await this.closeContext(carrier);
    }

    // Close browser
    if (this.browser) {
      try {
        await this.browser.close();
        this.browser = null;
        logger.info('Browser closed');
      } catch (error) {
        logger.warn({ error }, 'Error closing browser');
      }
    }
  }

  /**
   * Check if browser is currently active
   */
  isActive(): boolean {
    return this.browser !== null && this.browser.isConnected();
  }

  /**
   * Get count of active contexts
   */
  getActiveContextCount(): number {
    return this.contexts.size;
  }
}

// Singleton instance
export const browserManager = new BrowserManager();
