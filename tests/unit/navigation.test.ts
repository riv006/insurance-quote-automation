import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Page } from 'playwright';
import {
  navigateToUrl,
  waitForSelector,
  waitForNavigation,
  clickElement,
  performLogin,
  isOnPage,
} from '../../src/browser/navigation-helpers.js';
import { CarrierConfig, ActionMapping } from '../../src/types/carrier-config.js';
import { NavigationError, TimeoutError, SelectorError } from '../../src/utils/errors.js';

// Mock Page object
function createMockPage(overrides: Partial<Page> = {}): Page {
  return {
    goto: vi.fn().mockResolvedValue(null),
    waitForSelector: vi.fn().mockResolvedValue(null),
    waitForURL: vi.fn().mockResolvedValue(null),
    waitForLoadState: vi.fn().mockResolvedValue(null),
    waitForTimeout: vi.fn().mockResolvedValue(null),
    fill: vi.fn().mockResolvedValue(null),
    click: vi.fn().mockResolvedValue(null),
    url: vi.fn().mockReturnValue('https://example.com/quote'),
    locator: vi.fn().mockReturnValue({
      count: vi.fn().mockResolvedValue(1),
      first: vi.fn().mockReturnValue({
        click: vi.fn().mockResolvedValue(null),
      }),
      scrollIntoViewIfNeeded: vi.fn().mockResolvedValue(null),
    }),
    ...overrides,
  } as unknown as Page;
}

describe('Navigation Helpers', () => {
  describe('navigateToUrl', () => {
    it('should navigate to URL successfully', async () => {
      const mockPage = createMockPage();

      await navigateToUrl(mockPage, 'https://example.com/portal', 'test-carrier');

      expect(mockPage.goto).toHaveBeenCalledWith('https://example.com/portal', {
        waitUntil: 'domcontentloaded',
        timeout: expect.any(Number),
      });
    });

    it('should throw NavigationError on failure', async () => {
      const mockPage = createMockPage({
        goto: vi.fn().mockRejectedValue(new Error('Network error')),
      });

      await expect(
        navigateToUrl(mockPage, 'https://example.com/portal', 'test-carrier')
      ).rejects.toThrow(NavigationError);
    });
  });

  describe('waitForSelector', () => {
    it('should wait for selector successfully', async () => {
      const mockPage = createMockPage();

      await waitForSelector(mockPage, '#myElement', 'test-carrier');

      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#myElement', {
        timeout: expect.any(Number),
      });
    });

    it('should throw TimeoutError when selector not found', async () => {
      const mockPage = createMockPage({
        waitForSelector: vi.fn().mockRejectedValue(new Error('Timeout')),
      });

      await expect(
        waitForSelector(mockPage, '#missing', 'test-carrier')
      ).rejects.toThrow(TimeoutError);
    });

    it('should use custom timeout', async () => {
      const mockPage = createMockPage();

      await waitForSelector(mockPage, '#myElement', 'test-carrier', 5000);

      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#myElement', {
        timeout: 5000,
      });
    });
  });

  describe('waitForNavigation', () => {
    it('should wait for load state by default', async () => {
      const mockPage = createMockPage();

      await waitForNavigation(mockPage, 'test-carrier');

      expect(mockPage.waitForLoadState).toHaveBeenCalledWith('domcontentloaded', {
        timeout: expect.any(Number),
      });
    });

    it('should wait for URL pattern when specified', async () => {
      const mockPage = createMockPage();

      await waitForNavigation(mockPage, 'test-carrier', {
        urlPattern: '/result',
      });

      expect(mockPage.waitForURL).toHaveBeenCalledWith('/result', {
        timeout: expect.any(Number),
      });
    });

    it('should throw NavigationError on timeout', async () => {
      const mockPage = createMockPage({
        waitForLoadState: vi.fn().mockRejectedValue(new Error('Timeout')),
      });

      await expect(
        waitForNavigation(mockPage, 'test-carrier')
      ).rejects.toThrow(NavigationError);
    });
  });

  describe('clickElement', () => {
    it('should click element successfully', async () => {
      const mockClick = vi.fn().mockResolvedValue(null);
      const mockPage = createMockPage({
        locator: vi.fn().mockReturnValue({
          count: vi.fn().mockResolvedValue(1),
          first: vi.fn().mockReturnValue({
            click: mockClick,
          }),
        }),
      });

      const action: ActionMapping = {
        selector: '#submitBtn',
      };

      await clickElement(mockPage, action, 'test-carrier');

      expect(mockPage.locator).toHaveBeenCalledWith('#submitBtn');
      expect(mockClick).toHaveBeenCalled();
    });

    it('should try fallback selectors', async () => {
      const mockClick = vi.fn().mockResolvedValue(null);
      let callCount = 0;

      const mockPage = createMockPage({
        locator: vi.fn().mockImplementation((selector) => ({
          count: vi.fn().mockImplementation(() => {
            callCount++;
            // First selector fails, second succeeds
            return Promise.resolve(callCount > 1 ? 1 : 0);
          }),
          first: vi.fn().mockReturnValue({
            click: mockClick,
          }),
        })),
      });

      const action: ActionMapping = {
        selector: '#missing',
        selectorFallbacks: ['#fallback'],
      };

      await clickElement(mockPage, action, 'test-carrier');

      expect(mockPage.locator).toHaveBeenCalledWith('#missing');
      expect(mockPage.locator).toHaveBeenCalledWith('#fallback');
      expect(mockClick).toHaveBeenCalled();
    });

    it('should throw SelectorError when no selectors work', async () => {
      const mockPage = createMockPage({
        locator: vi.fn().mockReturnValue({
          count: vi.fn().mockResolvedValue(0),
        }),
      });

      const action: ActionMapping = {
        selector: '#missing',
        selectorFallbacks: ['#alsoMissing'],
      };

      await expect(
        clickElement(mockPage, action, 'test-carrier')
      ).rejects.toThrow(SelectorError);
    });

    it('should wait for element if waitFor specified', async () => {
      const mockPage = createMockPage();
      const action: ActionMapping = {
        selector: '#submitBtn',
        waitFor: '#form-loaded',
      };

      await clickElement(mockPage, action, 'test-carrier');

      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#form-loaded', expect.any(Object));
    });

    it('should apply delay after click if specified', async () => {
      const mockPage = createMockPage();
      const action: ActionMapping = {
        selector: '#submitBtn',
        delayAfter: 1000,
      };

      await clickElement(mockPage, action, 'test-carrier');

      expect(mockPage.waitForTimeout).toHaveBeenCalledWith(1000);
    });
  });

  describe('performLogin', () => {
    const mockConfig: CarrierConfig = {
      carrier: 'test-carrier',
      carrierDisplayName: 'Test Carrier',
      portalUrl: 'https://example.com',
      loginRequired: true,
      login: {
        usernameSelector: '#username',
        passwordSelector: '#password',
        submitSelector: '#loginBtn',
        successIndicator: '.dashboard',
      },
      mappings: {},
      actions: {
        submit: { selector: '#submit' },
        quoteResult: { selector: '#result' },
      },
      resultExtraction: {},
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
      version: '1.0.0',
    };

    it('should perform login successfully', async () => {
      const mockPage = createMockPage();

      await performLogin(mockPage, mockConfig, 'user@example.com', 'password123', 'test-carrier');

      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#username', expect.any(Object));
      expect(mockPage.fill).toHaveBeenCalledWith('#username', 'user@example.com');
      expect(mockPage.fill).toHaveBeenCalledWith('#password', 'password123');
      expect(mockPage.click).toHaveBeenCalledWith('#loginBtn');
      expect(mockPage.waitForSelector).toHaveBeenCalledWith('.dashboard', expect.any(Object));
    });

    it('should throw NavigationError when login config missing', async () => {
      const mockPage = createMockPage();
      const configWithoutLogin = { ...mockConfig, login: undefined };

      await expect(
        performLogin(mockPage, configWithoutLogin, 'user', 'pass', 'test-carrier')
      ).rejects.toThrow(NavigationError);
    });

    it('should throw NavigationError when success indicator not found', async () => {
      const mockPage = createMockPage({
        waitForSelector: vi.fn().mockImplementation((selector) => {
          if (selector === '.dashboard') {
            return Promise.reject(new Error('Timeout'));
          }
          return Promise.resolve(null);
        }),
      });

      await expect(
        performLogin(mockPage, mockConfig, 'user', 'pass', 'test-carrier')
      ).rejects.toThrow(NavigationError);
    });
  });

  describe('isOnPage', () => {
    it('should return true when URL contains pattern string', () => {
      const mockPage = createMockPage({
        url: vi.fn().mockReturnValue('https://example.com/quote/result'),
      });

      expect(isOnPage(mockPage, '/result')).toBe(true);
      expect(isOnPage(mockPage, '/quote')).toBe(true);
    });

    it('should return false when URL does not contain pattern', () => {
      const mockPage = createMockPage({
        url: vi.fn().mockReturnValue('https://example.com/login'),
      });

      expect(isOnPage(mockPage, '/result')).toBe(false);
    });

    it('should match regex patterns', () => {
      const mockPage = createMockPage({
        url: vi.fn().mockReturnValue('https://example.com/quote/12345'),
      });

      expect(isOnPage(mockPage, /\/quote\/\d+/)).toBe(true);
      expect(isOnPage(mockPage, /\/result\/\d+/)).toBe(false);
    });
  });
});
