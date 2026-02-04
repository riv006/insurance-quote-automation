import { Page } from 'playwright';
import { FieldMapping } from '../types/carrier-config.js';
import { FlattenedClientData } from '../types/client-data.js';
import { SelectorError } from '../utils/errors.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('form-automation');

const NAVIGATION_TIMEOUT = parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10);

/**
 * Transform a value based on the field's transform type
 */
function transformValue(value: string | number | undefined, transform?: FieldMapping['transform']): string {
  if (value === undefined || value === null) {
    return '';
  }

  const strValue = String(value);

  if (!transform) {
    return strValue;
  }

  switch (transform) {
    case 'date-dmy': {
      // Convert YYYY-MM-DD to DD/MM/YYYY
      const match = strValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
      }
      return strValue;
    }
    case 'date-mdy': {
      // Convert YYYY-MM-DD to MM/DD/YYYY
      const match = strValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        return `${match[2]}/${match[3]}/${match[1]}`;
      }
      return strValue;
    }
    case 'date-ymd': {
      // Already in YYYY-MM-DD format, just change separator
      return strValue.replace(/-/g, '/');
    }
    case 'currency': {
      // Format number as currency (no symbol, comma separated)
      const num = parseFloat(strValue);
      if (!isNaN(num)) {
        return num.toLocaleString('en-AU', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      }
      return strValue;
    }
    case 'phone': {
      // Strip non-numeric characters except +
      return strValue.replace(/[^\d+]/g, '');
    }
    default:
      return strValue;
  }
}

/**
 * Find an element using selector with fallbacks
 */
async function findElement(page: Page, mapping: FieldMapping, carrier: string): Promise<ReturnType<Page['locator']>> {
  const selectors = [mapping.selector, ...(mapping.selectorFallbacks || [])];

  for (const selector of selectors) {
    try {
      const locator = page.locator(selector);
      const count = await locator.count();
      if (count > 0) {
        logger.debug({ carrier, selector }, 'Found element');
        return locator.first();
      }
    } catch (error) {
      logger.debug({ carrier, selector, error }, 'Selector failed');
    }
  }

  throw new SelectorError(carrier, mapping.selector, {
    fallbacks: mapping.selectorFallbacks,
  });
}

/**
 * Fill a single form field based on its mapping
 */
async function fillField(
  page: Page,
  fieldName: string,
  mapping: FieldMapping,
  value: string | number | undefined,
  carrier: string
): Promise<void> {
  if (value === undefined || value === null || value === '') {
    logger.debug({ carrier, fieldName }, 'Skipping empty field');
    return;
  }

  // Wait for element if specified
  if (mapping.waitFor) {
    await page.waitForSelector(mapping.waitFor, { timeout: NAVIGATION_TIMEOUT });
  }

  const locator = await findElement(page, mapping, carrier);
  const transformedValue = transformValue(value, mapping.transform);

  logger.debug({ carrier, fieldName, elementType: mapping.elementType }, 'Filling field');

  switch (mapping.elementType) {
    case 'input':
    case 'textarea':
      await locator.fill(transformedValue);
      break;

    case 'select': {
      // Try to match by value first, then by option text
      const selectValue = findSelectValue(mapping.options, transformedValue);
      if (selectValue) {
        await locator.selectOption(selectValue);
      } else {
        // Try selecting by visible text
        await locator.selectOption({ label: transformedValue });
      }
      break;
    }

    case 'radio': {
      // Find the radio option that matches the value
      const radioValue = findSelectValue(mapping.options, transformedValue);
      if (radioValue) {
        const radioSelector = `${mapping.selector}[value="${radioValue}"]`;
        await page.click(radioSelector);
      } else {
        await locator.click();
      }
      break;
    }

    case 'checkbox':
      // Check if value is truthy
      const shouldCheck = transformedValue === 'true' || transformedValue === '1' || transformedValue === 'yes';
      if (shouldCheck) {
        await locator.check();
      } else {
        await locator.uncheck();
      }
      break;

    default:
      await locator.fill(transformedValue);
  }

  // Apply delay after filling if specified
  if (mapping.delayAfter) {
    await page.waitForTimeout(mapping.delayAfter);
  }
}

/**
 * Find the matching select option value
 */
function findSelectValue(options: FieldMapping['options'], value: string): string | null {
  if (!options) return null;

  // First try exact schemaValue match
  const schemaMatch = options.find(opt => opt.schemaValue === value);
  if (schemaMatch) return schemaMatch.value;

  // Then try exact value match
  const valueMatch = options.find(opt => opt.value === value);
  if (valueMatch) return valueMatch.value;

  // Then try text match (case insensitive)
  const textMatch = options.find(opt => opt.text.toLowerCase() === value.toLowerCase());
  if (textMatch) return textMatch.value;

  // Try partial match
  const partialMatch = options.find(opt =>
    opt.text.toLowerCase().includes(value.toLowerCase()) ||
    value.toLowerCase().includes(opt.text.toLowerCase())
  );
  if (partialMatch) return partialMatch.value;

  return null;
}

/**
 * Fill multiple form fields from client data
 */
export async function fillFormFields(
  page: Page,
  mappings: Record<string, FieldMapping>,
  data: FlattenedClientData,
  fieldNames: string[],
  carrier: string
): Promise<void> {
  for (const fieldName of fieldNames) {
    const mapping = mappings[fieldName];
    if (!mapping) {
      logger.debug({ carrier, fieldName }, 'No mapping found for field');
      continue;
    }

    const value = (data as unknown as Record<string, string | number | undefined>)[fieldName];

    try {
      await fillField(page, fieldName, mapping, value, carrier);
    } catch (error) {
      // Log but don't throw for individual field failures
      logger.warn({ carrier, fieldName, error }, 'Failed to fill field');
      throw error;
    }
  }
}

/**
 * Fill all form fields from client data (for single-page forms)
 */
export async function fillAllFormFields(
  page: Page,
  mappings: Record<string, FieldMapping>,
  data: FlattenedClientData,
  carrier: string
): Promise<void> {
  const fieldNames = Object.keys(mappings);
  await fillFormFields(page, mappings, data, fieldNames, carrier);
}

export { transformValue, findSelectValue };
