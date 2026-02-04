import { describe, it, expect } from 'vitest';
import { transformValue, findSelectValue } from '../../src/browser/form-automation.js';
import { FieldMapping } from '../../src/types/carrier-config.js';

describe('Form Automation Utilities', () => {
  describe('transformValue', () => {
    it('should return empty string for undefined value', () => {
      expect(transformValue(undefined)).toBe('');
    });

    it('should return value as string without transform', () => {
      expect(transformValue('hello')).toBe('hello');
      expect(transformValue(123)).toBe('123');
    });

    describe('date-dmy transform', () => {
      it('should convert YYYY-MM-DD to DD/MM/YYYY', () => {
        expect(transformValue('1990-01-15', 'date-dmy')).toBe('15/01/1990');
        expect(transformValue('2000-12-31', 'date-dmy')).toBe('31/12/2000');
      });

      it('should return original value for invalid date format', () => {
        expect(transformValue('15/01/1990', 'date-dmy')).toBe('15/01/1990');
        expect(transformValue('invalid', 'date-dmy')).toBe('invalid');
      });
    });

    describe('date-mdy transform', () => {
      it('should convert YYYY-MM-DD to MM/DD/YYYY', () => {
        expect(transformValue('1990-01-15', 'date-mdy')).toBe('01/15/1990');
        expect(transformValue('2000-12-31', 'date-mdy')).toBe('12/31/2000');
      });
    });

    describe('date-ymd transform', () => {
      it('should convert YYYY-MM-DD to YYYY/MM/DD', () => {
        expect(transformValue('1990-01-15', 'date-ymd')).toBe('1990/01/15');
      });
    });

    describe('currency transform', () => {
      it('should format number with commas', () => {
        expect(transformValue(100000, 'currency')).toBe('100,000');
        expect(transformValue(1500, 'currency')).toBe('1,500');
        expect(transformValue(500, 'currency')).toBe('500');
      });

      it('should handle string numbers', () => {
        expect(transformValue('100000', 'currency')).toBe('100,000');
      });

      it('should return original for invalid numbers', () => {
        expect(transformValue('not-a-number', 'currency')).toBe('not-a-number');
      });
    });

    describe('phone transform', () => {
      it('should strip non-numeric characters', () => {
        expect(transformValue('0412 345 678', 'phone')).toBe('0412345678');
        expect(transformValue('(02) 1234-5678', 'phone')).toBe('0212345678');
        expect(transformValue('+61 412 345 678', 'phone')).toBe('+61412345678');
      });
    });
  });

  describe('findSelectValue', () => {
    const options: FieldMapping['options'] = [
      { value: 'M', text: 'Male', schemaValue: 'male' },
      { value: 'F', text: 'Female', schemaValue: 'female' },
      { value: 'O', text: 'Other' },
    ];

    it('should return null for undefined options', () => {
      expect(findSelectValue(undefined, 'male')).toBeNull();
    });

    it('should match by schemaValue', () => {
      expect(findSelectValue(options, 'male')).toBe('M');
      expect(findSelectValue(options, 'female')).toBe('F');
    });

    it('should match by value', () => {
      expect(findSelectValue(options, 'M')).toBe('M');
      expect(findSelectValue(options, 'F')).toBe('F');
    });

    it('should match by text (case insensitive)', () => {
      expect(findSelectValue(options, 'Male')).toBe('M');
      expect(findSelectValue(options, 'FEMALE')).toBe('F');
      expect(findSelectValue(options, 'other')).toBe('O');
    });

    it('should return null for no match', () => {
      expect(findSelectValue(options, 'unknown')).toBeNull();
    });
  });
});
