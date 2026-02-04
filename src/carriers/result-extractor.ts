import { Page } from 'playwright';
import { CarrierConfig } from '../types/carrier-config.js';
import { Premium, CoverageDetails } from '../types/quote-result.js';
import { createChildLogger } from '../utils/logger.js';

const logger = createChildLogger('result-extractor');

/**
 * Parse a currency string to number
 */
function parseCurrency(value: string): number {
  // Remove currency symbols, spaces, and commas
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Extract text content from a selector
 */
async function extractText(page: Page, selector: string): Promise<string | null> {
  try {
    const element = page.locator(selector);
    const count = await element.count();
    if (count === 0) {
      return null;
    }
    const text = await element.first().textContent();
    return text?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Extract quote results from the page
 */
export async function extractQuoteResults(
  page: Page,
  config: CarrierConfig,
  carrier: string
): Promise<{
  premium?: Premium;
  coverage_details?: CoverageDetails;
  quote_reference?: string;
  raw_data: Record<string, unknown>;
}> {
  const extraction = config.resultExtraction;
  const rawData: Record<string, unknown> = {};

  logger.info({ carrier }, 'Extracting quote results');

  // Extract premium values
  let premiumMonthly = 0;
  let premiumAnnual = 0;

  if (extraction.premiumMonthly) {
    const monthlyText = await extractText(page, extraction.premiumMonthly);
    if (monthlyText) {
      premiumMonthly = parseCurrency(monthlyText);
      rawData.premiumMonthlyRaw = monthlyText;
    }
  }

  if (extraction.premiumAnnual) {
    const annualText = await extractText(page, extraction.premiumAnnual);
    if (annualText) {
      premiumAnnual = parseCurrency(annualText);
      rawData.premiumAnnualRaw = annualText;
    }
  }

  // If we only have monthly, calculate annual (approximate)
  if (premiumMonthly > 0 && premiumAnnual === 0) {
    premiumAnnual = premiumMonthly * 12;
  }
  // If we only have annual, calculate monthly
  if (premiumAnnual > 0 && premiumMonthly === 0) {
    premiumMonthly = premiumAnnual / 12;
  }

  const premium: Premium | undefined = (premiumMonthly > 0 || premiumAnnual > 0) ? {
    monthly: Math.round(premiumMonthly * 100) / 100,
    annual: Math.round(premiumAnnual * 100) / 100,
    frequency: 'monthly',
  } : undefined;

  // Extract quote reference
  let quoteReference: string | undefined;
  if (extraction.quoteReference) {
    const refText = await extractText(page, extraction.quoteReference);
    if (refText) {
      quoteReference = refText;
      rawData.quoteReference = refText;
    }
  }

  // Extract coverage details
  let productName: string | undefined;
  let sumInsured: number | undefined;
  let waitingPeriod: string | undefined;
  let benefitPeriod: string | undefined;
  const exclusions: string[] = [];

  if (extraction.productName) {
    const productText = await extractText(page, extraction.productName);
    if (productText) {
      productName = productText;
      rawData.productName = productText;
    }
  }

  if (extraction.sumInsured) {
    const sumText = await extractText(page, extraction.sumInsured);
    if (sumText) {
      sumInsured = parseCurrency(sumText);
      rawData.sumInsuredRaw = sumText;
    }
  }

  if (extraction.waitingPeriod) {
    const waitingText = await extractText(page, extraction.waitingPeriod);
    if (waitingText) {
      waitingPeriod = waitingText;
      rawData.waitingPeriod = waitingText;
    }
  }

  if (extraction.benefitPeriod) {
    const benefitText = await extractText(page, extraction.benefitPeriod);
    if (benefitText) {
      benefitPeriod = benefitText;
      rawData.benefitPeriod = benefitText;
    }
  }

  if (extraction.exclusions) {
    try {
      const elements = page.locator(extraction.exclusions);
      const count = await elements.count();
      for (let i = 0; i < count; i++) {
        const text = await elements.nth(i).textContent();
        if (text?.trim()) {
          exclusions.push(text.trim());
        }
      }
      if (exclusions.length > 0) {
        rawData.exclusions = exclusions;
      }
    } catch {
      // Ignore exclusions extraction errors
    }
  }

  const coverageDetails: CoverageDetails | undefined = (productName || sumInsured) ? {
    product: productName || config.carrierDisplayName,
    sum_insured: sumInsured || 0,
    waiting_period: waitingPeriod,
    benefit_period: benefitPeriod,
    exclusions: exclusions.length > 0 ? exclusions : undefined,
  } : undefined;

  logger.info({
    carrier,
    hasPremium: !!premium,
    hasQuoteRef: !!quoteReference,
    hasCoverageDetails: !!coverageDetails,
  }, 'Extraction complete');

  return {
    premium,
    coverage_details: coverageDetails,
    quote_reference: quoteReference,
    raw_data: rawData,
  };
}
