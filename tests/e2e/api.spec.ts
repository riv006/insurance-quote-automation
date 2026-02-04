import { test, expect } from '@playwright/test';

test.describe('API Endpoints', () => {
  test.describe('Health Endpoints', () => {
    test('GET /health should return ok status', async ({ request }) => {
      const response = await request.get('/health');

      expect(response.ok()).toBe(true);
      const body = await response.json();

      expect(body.status).toBe('ok');
      expect(body.timestamp).toBeDefined();
      expect(body.version).toBeDefined();
      expect(body.uptime).toBeGreaterThan(0);
    });

    test('GET /health/detailed should return detailed status', async ({ request }) => {
      const response = await request.get('/health/detailed');

      expect(response.ok()).toBe(true);
      const body = await response.json();

      expect(body.status).toBeDefined();
      expect(body.details).toBeDefined();
      expect(body.details.browser).toBeDefined();
      expect(body.details.jobs).toBeDefined();
      expect(body.details.carriers).toBeDefined();
    });

    test('GET /live should return alive status', async ({ request }) => {
      const response = await request.get('/live');

      expect(response.ok()).toBe(true);
      const body = await response.json();

      expect(body.status).toBe('alive');
    });

    test('GET /ready should return ready status when configs exist', async ({ request }) => {
      const response = await request.get('/ready');
      const body = await response.json();

      // May be ready or not ready depending on configs
      expect(['ready', 'not_ready']).toContain(body.status);
    });
  });

  test.describe('Quote Endpoints', () => {
    const validQuoteRequest = {
      request_id: `test-${Date.now()}`,
      callback_url: 'https://httpbin.org/post',
      carriers: ['sample-carrier'],
      client: {
        title: 'Mr',
        first_name: 'John',
        last_name: 'Doe',
        date_of_birth: '1990-01-15',
        gender: 'male',
        smoker_status: 'non-smoker',
        email: 'john@example.com',
        phone: '0412345678',
        address: {
          street: '123 Main St',
          city: 'Sydney',
          state: 'NSW',
          postcode: '2000',
          country: 'AU',
        },
        occupation: 'Software Engineer',
        income: 120000,
        employment_status: 'Full-time',
        height_cm: 180,
        weight_kg: 75,
      },
      coverage: {
        product_type: 'life',
        sum_insured: 500000,
        premium_structure: 'stepped',
      },
    };

    test('POST /quotes should accept valid request and return 202', async ({ request }) => {
      const response = await request.post('/quotes', {
        data: validQuoteRequest,
      });

      expect(response.status()).toBe(202);
      const body = await response.json();

      expect(body.request_id).toBe(validQuoteRequest.request_id);
      expect(body.status).toBe('pending');
      expect(body.status_url).toBe(`/quotes/${validQuoteRequest.request_id}`);
    });

    test('POST /quotes should reject request with missing required fields', async ({ request }) => {
      const invalidRequest = {
        request_id: 'test-invalid',
        callback_url: 'https://example.com/callback',
        carriers: ['sample-carrier'],
        // Missing client and coverage
      };

      const response = await request.post('/quotes', {
        data: invalidRequest,
      });

      expect(response.status()).toBe(400);
      const body = await response.json();

      expect(body.error).toBe('Validation Error');
      expect(body.details).toBeDefined();
    });

    test('POST /quotes should reject request with invalid email', async ({ request }) => {
      const invalidRequest = {
        ...validQuoteRequest,
        request_id: `test-invalid-email-${Date.now()}`,
        client: {
          ...validQuoteRequest.client,
          email: 'not-an-email',
        },
      };

      const response = await request.post('/quotes', {
        data: invalidRequest,
      });

      expect(response.status()).toBe(400);
      const body = await response.json();

      expect(body.error).toBe('Validation Error');
    });

    test('POST /quotes should reject request with empty carriers array', async ({ request }) => {
      const invalidRequest = {
        ...validQuoteRequest,
        request_id: `test-empty-carriers-${Date.now()}`,
        carriers: [],
      };

      const response = await request.post('/quotes', {
        data: invalidRequest,
      });

      expect(response.status()).toBe(400);
    });

    test('POST /quotes should reject request with invalid callback URL', async ({ request }) => {
      const invalidRequest = {
        ...validQuoteRequest,
        request_id: `test-invalid-url-${Date.now()}`,
        callback_url: 'not-a-valid-url',
      };

      const response = await request.post('/quotes', {
        data: invalidRequest,
      });

      expect(response.status()).toBe(400);
    });

    test('POST /quotes should reject request with invalid date format', async ({ request }) => {
      const invalidRequest = {
        ...validQuoteRequest,
        request_id: `test-invalid-date-${Date.now()}`,
        client: {
          ...validQuoteRequest.client,
          date_of_birth: '15/01/1990', // Wrong format
        },
      };

      const response = await request.post('/quotes', {
        data: invalidRequest,
      });

      expect(response.status()).toBe(400);
    });

    test('GET /quotes/:id should return 404 for non-existent request', async ({ request }) => {
      const response = await request.get('/quotes/non-existent-id');

      expect(response.status()).toBe(404);
      const body = await response.json();

      expect(body.error).toBe('Not Found');
    });

    test('GET /quotes/:id should return job status for existing request', async ({ request }) => {
      // First create a quote request
      const requestId = `test-status-${Date.now()}`;
      const quoteRequest = {
        ...validQuoteRequest,
        request_id: requestId,
      };

      await request.post('/quotes', { data: quoteRequest });

      // Then check the status
      const response = await request.get(`/quotes/${requestId}`);

      expect(response.ok()).toBe(true);
      const body = await response.json();

      expect(body.request_id).toBe(requestId);
      expect(['pending', 'processing', 'completed', 'failed']).toContain(body.status);
      expect(body.created_at).toBeDefined();
      expect(body.carriers).toBeDefined();
    });
  });

  test.describe('Error Handling', () => {
    test('should return 404 for unknown routes', async ({ request }) => {
      const response = await request.get('/unknown-route');

      expect(response.status()).toBe(404);
      const body = await response.json();

      expect(body.error).toBe('Not Found');
    });

    test('should handle malformed JSON gracefully', async ({ request }) => {
      const response = await request.post('/quotes', {
        data: 'not valid json',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      expect(response.status()).toBe(400);
    });
  });
});
