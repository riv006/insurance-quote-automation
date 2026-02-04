import { describe, it, expect } from 'vitest';
import {
  AutomationError,
  LoginError,
  NavigationError,
  SelectorError,
  TimeoutError,
  ValidationError,
  ConfigError,
  toQuoteError,
} from '../../src/utils/errors.js';
import { flattenClientData, QuoteRequest } from '../../src/types/client-data.js';

describe('Error Classes', () => {
  describe('AutomationError', () => {
    it('should create error with carrier and type', () => {
      const error = new AutomationError('Test error', 'test-carrier', 'test_type', { foo: 'bar' });

      expect(error.message).toBe('Test error');
      expect(error.carrier).toBe('test-carrier');
      expect(error.errorType).toBe('test_type');
      expect(error.details).toEqual({ foo: 'bar' });
      expect(error.name).toBe('AutomationError');
    });
  });

  describe('LoginError', () => {
    it('should create login error with correct type', () => {
      const error = new LoginError('test-carrier', 'Invalid credentials');

      expect(error.message).toBe('Invalid credentials');
      expect(error.carrier).toBe('test-carrier');
      expect(error.errorType).toBe('login_failed');
      expect(error.name).toBe('LoginError');
    });
  });

  describe('NavigationError', () => {
    it('should create navigation error with correct type', () => {
      const error = new NavigationError('test-carrier', 'Page not found');

      expect(error.errorType).toBe('navigation_failed');
      expect(error.name).toBe('NavigationError');
    });
  });

  describe('SelectorError', () => {
    it('should create selector error with selector in message', () => {
      const error = new SelectorError('test-carrier', '#myElement');

      expect(error.message).toBe('Selector not found: #myElement');
      expect(error.errorType).toBe('selector_not_found');
      expect(error.details?.selector).toBe('#myElement');
    });
  });

  describe('TimeoutError', () => {
    it('should create timeout error with correct type', () => {
      const error = new TimeoutError('test-carrier', 'Operation timed out');

      expect(error.errorType).toBe('timeout');
      expect(error.name).toBe('TimeoutError');
    });
  });

  describe('ValidationError', () => {
    it('should create validation error with correct type', () => {
      const error = new ValidationError('test-carrier', 'Invalid input');

      expect(error.errorType).toBe('validation_error');
    });
  });

  describe('ConfigError', () => {
    it('should create config error with carrier', () => {
      const error = new ConfigError('Config not found', 'test-carrier');

      expect(error.message).toBe('Config not found');
      expect(error.carrier).toBe('test-carrier');
      expect(error.name).toBe('ConfigError');
    });
  });
});

describe('toQuoteError', () => {
  it('should convert AutomationError to QuoteError', () => {
    const error = new LoginError('test-carrier', 'Invalid login');
    const quoteError = toQuoteError(error, 'test-carrier');

    expect(quoteError.carrier).toBe('test-carrier');
    expect(quoteError.error_type).toBe('login_failed');
    expect(quoteError.message).toBe('Invalid login');
    expect(quoteError.stack).toBeDefined();
  });

  it('should convert regular Error to QuoteError with unknown type', () => {
    const error = new Error('Something went wrong');
    const quoteError = toQuoteError(error, 'test-carrier');

    expect(quoteError.carrier).toBe('test-carrier');
    expect(quoteError.error_type).toBe('unknown');
    expect(quoteError.message).toBe('Something went wrong');
  });

  it('should convert non-Error to QuoteError', () => {
    const quoteError = toQuoteError('String error', 'test-carrier');

    expect(quoteError.carrier).toBe('test-carrier');
    expect(quoteError.error_type).toBe('unknown');
    expect(quoteError.message).toBe('String error');
  });
});

describe('flattenClientData', () => {
  const mockRequest: QuoteRequest = {
    request_id: 'test-123',
    callback_url: 'https://example.com/callback',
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
      occupation_duties: 'Writing code',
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

  it('should flatten nested client data', () => {
    const flattened = flattenClientData(mockRequest);

    expect(flattened.first_name).toBe('John');
    expect(flattened.last_name).toBe('Doe');
    expect(flattened.street_address).toBe('123 Main St');
    expect(flattened.city).toBe('Sydney');
    expect(flattened.state).toBe('NSW');
    expect(flattened.postcode).toBe('2000');
    expect(flattened.country).toBe('AU');
  });

  it('should include coverage data', () => {
    const flattened = flattenClientData(mockRequest);

    expect(flattened.product_type).toBe('life');
    expect(flattened.sum_insured).toBe(500000);
    expect(flattened.premium_structure).toBe('stepped');
  });

  it('should handle optional fields', () => {
    const flattened = flattenClientData(mockRequest);

    expect(flattened.title).toBe('Mr');
    expect(flattened.occupation_duties).toBe('Writing code');
  });
});
