import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  QuoteRequestSchema,
  ClientSchema,
  CoverageSchema,
  AddressSchema,
} from '../../src/types/client-data.js';

describe('Zod Schemas', () => {
  describe('AddressSchema', () => {
    it('should validate valid address', () => {
      const address = {
        street: '123 Main St',
        city: 'Sydney',
        state: 'NSW',
        postcode: '2000',
        country: 'AU',
      };

      const result = AddressSchema.safeParse(address);
      expect(result.success).toBe(true);
    });

    it('should reject invalid country', () => {
      const address = {
        street: '123 Main St',
        city: 'Sydney',
        state: 'NSW',
        postcode: '2000',
        country: 'US', // Invalid - only AU and NZ allowed
      };

      const result = AddressSchema.safeParse(address);
      expect(result.success).toBe(false);
    });

    it('should require all fields', () => {
      const address = {
        street: '123 Main St',
        city: 'Sydney',
      };

      const result = AddressSchema.safeParse(address);
      expect(result.success).toBe(false);
    });
  });

  describe('ClientSchema', () => {
    const validClient = {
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
      occupation: 'Engineer',
      income: 100000,
      employment_status: 'Full-time',
      height_cm: 180,
      weight_kg: 75,
    };

    it('should validate valid client', () => {
      const result = ClientSchema.safeParse(validClient);
      expect(result.success).toBe(true);
    });

    it('should reject invalid email', () => {
      const client = { ...validClient, email: 'not-an-email' };
      const result = ClientSchema.safeParse(client);
      expect(result.success).toBe(false);
    });

    it('should reject invalid date format', () => {
      const client = { ...validClient, date_of_birth: '15/01/1990' };
      const result = ClientSchema.safeParse(client);
      expect(result.success).toBe(false);
    });

    it('should reject invalid gender', () => {
      const client = { ...validClient, gender: 'other' };
      const result = ClientSchema.safeParse(client);
      expect(result.success).toBe(false);
    });

    it('should reject negative income', () => {
      const client = { ...validClient, income: -1000 };
      const result = ClientSchema.safeParse(client);
      expect(result.success).toBe(false);
    });

    it('should allow optional title', () => {
      const client = { ...validClient, title: 'Mr' };
      const result = ClientSchema.safeParse(client);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('Mr');
      }
    });
  });

  describe('CoverageSchema', () => {
    it('should validate valid coverage', () => {
      const coverage = {
        product_type: 'life',
        sum_insured: 500000,
        premium_structure: 'stepped',
      };

      const result = CoverageSchema.safeParse(coverage);
      expect(result.success).toBe(true);
    });

    it('should reject invalid product type', () => {
      const coverage = {
        product_type: 'invalid',
        premium_structure: 'stepped',
      };

      const result = CoverageSchema.safeParse(coverage);
      expect(result.success).toBe(false);
    });

    it('should reject invalid premium structure', () => {
      const coverage = {
        product_type: 'life',
        premium_structure: 'invalid',
      };

      const result = CoverageSchema.safeParse(coverage);
      expect(result.success).toBe(false);
    });

    it('should allow optional fields', () => {
      const coverage = {
        product_type: 'income_protection',
        monthly_benefit: 5000,
        waiting_period: 30,
        benefit_period: '2 years',
        premium_structure: 'level',
      };

      const result = CoverageSchema.safeParse(coverage);
      expect(result.success).toBe(true);
    });
  });

  describe('QuoteRequestSchema', () => {
    const validRequest = {
      request_id: 'req-123',
      callback_url: 'https://example.com/callback',
      carriers: ['sample-carrier'],
      client: {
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
        occupation: 'Engineer',
        income: 100000,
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

    it('should validate valid request', () => {
      const result = QuoteRequestSchema.safeParse(validRequest);
      expect(result.success).toBe(true);
    });

    it('should reject empty carriers array', () => {
      const request = { ...validRequest, carriers: [] };
      const result = QuoteRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    it('should reject invalid callback URL', () => {
      const request = { ...validRequest, callback_url: 'not-a-url' };
      const result = QuoteRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    it('should reject empty request_id', () => {
      const request = { ...validRequest, request_id: '' };
      const result = QuoteRequestSchema.safeParse(request);
      expect(result.success).toBe(false);
    });

    it('should allow optional credentials', () => {
      const request = {
        ...validRequest,
        credentials: {
          'sample-carrier': {
            username: 'user',
            password: 'pass',
          },
        },
      };
      const result = QuoteRequestSchema.safeParse(request);
      expect(result.success).toBe(true);
    });
  });
});
