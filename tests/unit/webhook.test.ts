import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendWebhook } from '../../src/webhook/webhook-client.js';
import { QuoteResponse } from '../../src/types/quote-result.js';

describe('Webhook Client', () => {
  const mockResponse: QuoteResponse = {
    request_id: 'test-123',
    status: 'completed',
    completed_at: new Date().toISOString(),
    quotes: [
      {
        carrier: 'sample-carrier',
        carrier_display_name: 'Sample Insurance Co',
        status: 'success',
        premium: {
          monthly: 100,
          annual: 1200,
          frequency: 'monthly',
        },
      },
    ],
    errors: [],
    total_duration_ms: 5000,
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should send webhook successfully on first attempt', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse);
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://example.com/callback',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-Request-ID': 'test-123',
        }),
        body: JSON.stringify(mockResponse),
      })
    );
  });

  it('should retry on 5xx errors', async () => {
    let attempts = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      attempts++;
      if (attempts < 3) {
        return Promise.resolve({ ok: false, status: 500, statusText: 'Server Error' });
      }
      return Promise.resolve({ ok: true, status: 200 });
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse, {
      maxRetries: 3,
      initialDelayMs: 100,
    });

    // Run through all timers and retries
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('should not retry on 4xx errors', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse);
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('should retry on network errors', async () => {
    let attempts = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      attempts++;
      if (attempts < 2) {
        return Promise.reject(new Error('Network error'));
      }
      return Promise.resolve({ ok: true, status: 200 });
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse, {
      maxRetries: 3,
      initialDelayMs: 100,
    });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('should fail after max retries', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse, {
      maxRetries: 3,
      initialDelayMs: 100,
    });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('should use exponential backoff', async () => {
    const delays: number[] = [];
    const originalSetTimeout = global.setTimeout;

    vi.spyOn(global, 'setTimeout').mockImplementation((fn: Function, delay?: number) => {
      if (delay && delay > 0) {
        delays.push(delay);
      }
      return originalSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>;
    });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Server Error',
    });
    global.fetch = mockFetch;

    const resultPromise = sendWebhook('https://example.com/callback', mockResponse, {
      maxRetries: 3,
      initialDelayMs: 1000,
      backoffMultiplier: 2,
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    // Should have delays: 1000ms, 2000ms (after 2 failed attempts, no delay before 3rd)
    expect(delays).toContain(1000);
    expect(delays).toContain(2000);
  });
});
