/**
 * Insurance Quote Automation Script Template
 *
 * Usage: npx tsx scripts/run-{carrier}-quote.ts
 *
 * Before using:
 * 1. Update TEST_USER with client details
 * 2. Update COVERAGE with requested amounts
 * 3. Adjust selectors based on portal reconnaissance
 */

import { chromium, Page } from 'playwright';

// ============================================
// CONFIGURATION - Update these values
// ============================================

const TEST_USER = {
  firstName: 'John',
  lastName: 'Smith',
  email: 'john.smith@example.com',
  phone: '0412345678',
  dateOfBirth: '1985-06-15',
  gender: 'male',
  smokerStatus: 'non-smoker',
};

const COVERAGE = {
  lifeCover: 400000,
  criticalIllness: 150000,
};

// ============================================
// HELPER FUNCTIONS
// ============================================

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// CARRIER QUOTE FUNCTION - Customize this
// ============================================

async function runCarrierQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('CARRIER NAME - Quote');
  console.log('='.repeat(60));

  // Navigate to portal
  await page.goto('https://portal.example.com/quote');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Personal Information
  console.log('\n📝 Step 1: Personal Information');

  // Fill basic fields
  await page.fill('#firstName', TEST_USER.firstName);
  await page.fill('#lastName', TEST_USER.lastName);
  await page.fill('#dob', TEST_USER.dateOfBirth);

  // Click radio buttons via labels (for hidden inputs)
  await page.click('label[for="gender-male"]');
  await page.click('label[for="non-smoker"]');

  console.log('   ✅ Personal info completed');
  await page.screenshot({ path: 'screenshots/carrier-step1.png', fullPage: true });

  // Continue to next step
  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Coverage Selection
  console.log('\n📝 Step 2: Coverage Selection');

  // For checkboxes - click to select
  const lifeCoverCard = page.locator('text=Life Cover').first();
  if (await lifeCoverCard.count() > 0) {
    await lifeCoverCard.click();
    await delay(500);
    console.log('   ✅ Selected: Life Cover');
  }

  // For inputs - triple-click + fill (React compatible)
  const inputs = page.locator('input:visible');
  const inputCount = await inputs.count();

  if (inputCount >= 1) {
    const firstInput = inputs.nth(0);
    await firstInput.click({ clickCount: 3 });
    await delay(100);
    await firstInput.fill(String(COVERAGE.lifeCover));
    console.log(`   ✅ Life Cover: $${COVERAGE.lifeCover.toLocaleString()}`);
  }

  await page.screenshot({ path: 'screenshots/carrier-step2.png', fullPage: true });

  // Submit for quote
  await page.click('button:has-text("Get Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Step 3: Extract Results
  console.log('\n💰 Quote Results');
  await page.screenshot({ path: 'screenshots/carrier-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();

  // Extract premium with fallback patterns
  let premiumMatch = resultText.match(/\$[\d,]+\.?\d*\s*per month/i);
  if (!premiumMatch) {
    const amountMatch = resultText.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);
    if (amountMatch) {
      premiumMatch = [amountMatch[1] + ' per month'];
    }
  }

  console.log('\n   ┌─────────────────────────────────────┐');
  console.log('   │         CARRIER QUOTE               │');
  console.log('   ├─────────────────────────────────────┤');
  if (premiumMatch) {
    console.log(`   │ Monthly Premium: ${premiumMatch[0].padEnd(18)} │`);
  } else {
    console.log('   │ Premium: NOT FOUND                 │');
  }
  console.log('   └─────────────────────────────────────┘');

  return { carrier: 'Carrier Name', premium: premiumMatch?.[0] };
}

// ============================================
// MAIN EXECUTION
// ============================================

async function main() {
  console.log('🚀 INSURANCE QUOTE AUTOMATION');
  console.log('═'.repeat(50));
  console.log(`\nClient: ${TEST_USER.firstName} ${TEST_USER.lastName}`);
  console.log(`DOB: ${TEST_USER.dateOfBirth} | Gender: ${TEST_USER.gender} | Smoker: ${TEST_USER.smokerStatus}`);
  console.log(`\nRequested Coverage:`);
  console.log(`  • Life Cover: $${COVERAGE.lifeCover.toLocaleString()}`);
  console.log(`  • Critical Illness: $${COVERAGE.criticalIllness.toLocaleString()}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  let result;

  try {
    result = await runCarrierQuote(page);
  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: 'screenshots/error.png', fullPage: true });
  }

  await browser.close();

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('QUOTE SUMMARY');
  console.log('═'.repeat(60));
  console.log(`\nCarrier: ${result?.carrier || 'Unknown'}`);
  console.log(`Premium: ${result?.premium || 'N/A'}`);
  console.log('\n✅ Screenshots saved to ./screenshots/');
}

main().catch(console.error);
