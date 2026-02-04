import { chromium, Page } from 'playwright';

const TEST_USER = {
  firstName: 'John',
  lastName: 'Smith',
  email: 'john.smith@example.com',
  phone: '0412345678',
  dateOfBirth: '1985-06-15',
  gender: 'male',
  smokerStatus: 'non-smoker',
};

const COVERAGE_OPTIONS = {
  lifeCover: 250000,
  expensesCover: 28000,
  hasExistingCover: true,
  existingCoverType: 'Life and Health Package',
  existingCoverAmount: 400000,
};

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runAIAQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('AIA QUOTE');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/aia');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Click "Get Started" on welcome page
  const getStartedBtn = page.locator('button:has-text("Get Started")');
  if (await getStartedBtn.count() > 0) {
    console.log('\n📝 Clicking Get Started...');
    await getStartedBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 1: Personal Information
  console.log('\n📝 Step 1: Personal Information');
  await page.screenshot({ path: 'screenshots/aia-step1.png', fullPage: true });

  // Fill form fields
  await page.locator('#firstName').fill(TEST_USER.firstName);
  await page.locator('#lastName').fill(TEST_USER.lastName);
  await page.locator('#dob').fill(TEST_USER.dateOfBirth);
  console.log('   ✅ Name and DOB filled');

  // Gender - click label for Male
  await page.locator('label[for="gender-male"]').click().catch(() =>
    page.locator('label:has-text("Male")').first().click()
  );
  console.log('   ✅ Gender: Male');

  // Smoker - click label for Non-Smoker
  await page.locator('label[for="non-smoker"]').click().catch(() =>
    page.locator('label:has-text("Non-Smoker"), label:has-text("No")').first().click()
  );
  console.log('   ✅ Smoker: No');

  await page.screenshot({ path: 'screenshots/aia-step1-filled.png', fullPage: true });

  // Continue to next step
  await page.locator('button:has-text("Continue")').click();
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Health/Coverage
  console.log('\n📝 Step 2: Continuing...');
  await page.screenshot({ path: 'screenshots/aia-step2.png', fullPage: true });

  let continueBtn = page.locator('button:has-text("Continue"), button:has-text("Next")').first();
  if (await continueBtn.count() > 0) {
    await continueBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 3
  console.log('\n📝 Step 3: Continuing...');
  await page.screenshot({ path: 'screenshots/aia-step3.png', fullPage: true });

  // Check for existing cover question
  const pageText = await page.locator('body').innerText();
  if (pageText.toLowerCase().includes('existing')) {
    const yesBtn = page.locator('label:has-text("Yes"), button:has-text("Yes")').first();
    if (await yesBtn.count() > 0) {
      await yesBtn.click();
      console.log('   ✅ Has existing cover: Yes');
      await delay(500);
    }
  }

  continueBtn = page.locator('button:has-text("Continue"), button:has-text("Get Quote"), button:has-text("Calculate")').first();
  if (await continueBtn.count() > 0) {
    await continueBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 4 / Results
  console.log('\n📝 Step 4: Getting results...');
  await page.screenshot({ path: 'screenshots/aia-step4.png', fullPage: true });

  continueBtn = page.locator('button:has-text("Get Quote"), button:has-text("Calculate"), button:has-text("View")').first();
  if (await continueBtn.count() > 0) {
    await continueBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(2000);
  }

  // Extract results
  console.log('\n💰 Extracting AIA quote...');
  await page.screenshot({ path: 'screenshots/aia-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  const premiumMatch = resultText.match(/\$([\d,]+\.?\d*)\s*(?:per month|\/month|monthly)/i);
  const allPrices = resultText.match(/\$[\d,]+\.?\d*/g);

  console.log('\n   📋 AIA QUOTE:');
  if (premiumMatch) {
    console.log(`   Monthly Premium: ${premiumMatch[0]}`);
  }
  if (allPrices && allPrices.length > 0) {
    console.log(`   All amounts: ${allPrices.slice(0, 5).join(', ')}`);
  }

  return { carrier: 'AIA', premium: premiumMatch?.[0], prices: allPrices };
}

async function runAsteronQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('ASTERON LIFE QUOTE');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/asteron');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Personal Details
  console.log('\n📝 Step 1: Personal Details');
  await page.screenshot({ path: 'screenshots/asteron-step1.png', fullPage: true });

  // Select Title
  const titleSelect = page.locator('select').first();
  if (await titleSelect.count() > 0) {
    await titleSelect.selectOption('Mr');
    console.log('   ✅ Title: Mr');
  }

  // Fill name fields
  await page.locator('#firstName, input[name="firstName"]').first().fill(TEST_USER.firstName);
  await page.locator('#lastName, input[name="lastName"]').first().fill(TEST_USER.lastName);
  console.log('   ✅ Name filled');

  // Fill DOB
  await page.locator('#dob, input[type="date"]').first().fill(TEST_USER.dateOfBirth);
  console.log('   ✅ DOB filled');

  // Gender - radio button
  await page.locator('input[type="radio"][value="male"], input[type="radio"]#male').first().click().catch(async () => {
    await page.locator('label:has-text("Male")').first().click();
  });
  console.log('   ✅ Gender: Male');

  // Smoker - radio button
  await page.locator('input[type="radio"][value="non-smoker"], input[type="radio"]#non-smoker').first().click().catch(async () => {
    await page.locator('label:has-text("Non-smoker")').first().click();
  });
  console.log('   ✅ Smoker: Non-smoker');

  await page.screenshot({ path: 'screenshots/asteron-step1-filled.png', fullPage: true });

  // Continue
  await page.locator('button:has-text("Continue")').click();
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Occupation & Income
  console.log('\n📝 Step 2: Occupation & Income');
  await page.screenshot({ path: 'screenshots/asteron-step2.png', fullPage: true });

  // Fill any visible fields
  const occupationInput = page.locator('input[name="occupation"], #occupation').first();
  if (await occupationInput.count() > 0) {
    await occupationInput.fill('Software Engineer');
    console.log('   ✅ Occupation filled');
  }

  const incomeInput = page.locator('input[name="income"], #income, input[type="number"]').first();
  if (await incomeInput.count() > 0) {
    await incomeInput.fill('120000');
    console.log('   ✅ Income filled');
  }

  // Continue
  let continueBtn = page.locator('button:has-text("Continue")').first();
  if (await continueBtn.count() > 0) {
    await continueBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 3: Products
  console.log('\n📝 Step 3: Products');
  await page.screenshot({ path: 'screenshots/asteron-step3.png', fullPage: true });

  // Try to enable/select Life Cover product
  const lifeCoverCheckbox = page.locator('input[type="checkbox"]').first();
  if (await lifeCoverCheckbox.count() > 0) {
    await lifeCoverCheckbox.check();
    console.log('   ✅ Life Cover selected');
  }

  // Fill coverage amount
  const coverInput = page.locator('input[type="number"], input[name*="cover"], input[name*="amount"]').first();
  if (await coverInput.count() > 0) {
    await coverInput.fill(String(COVERAGE_OPTIONS.lifeCover));
    console.log(`   ✅ Cover amount: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  }

  // Continue
  continueBtn = page.locator('button:has-text("Continue"), button:has-text("Next")').first();
  if (await continueBtn.count() > 0) {
    await continueBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 4: Summary / Results
  console.log('\n📝 Step 4: Summary');
  await page.screenshot({ path: 'screenshots/asteron-step4.png', fullPage: true });

  // Check for Get Quote button
  const getQuoteBtn = page.locator('button:has-text("Get Quote"), button:has-text("Calculate"), button:has-text("Submit")').first();
  if (await getQuoteBtn.count() > 0) {
    await getQuoteBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(2000);
  }

  // Extract results
  console.log('\n💰 Extracting Asteron quote...');
  await page.screenshot({ path: 'screenshots/asteron-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  const premiumMatch = resultText.match(/\$([\d,]+\.?\d*)\s*(?:per month|\/month|monthly)/i);
  const allPrices = resultText.match(/\$[\d,]+\.?\d*/g);

  console.log('\n   📋 ASTERON QUOTE:');
  if (premiumMatch) {
    console.log(`   Monthly Premium: ${premiumMatch[0]}`);
  }
  if (allPrices && allPrices.length > 0) {
    console.log(`   All amounts: ${allPrices.slice(0, 5).join(', ')}`);
  }

  return { carrier: 'Asteron Life', premium: premiumMatch?.[0], prices: allPrices };
}

async function main() {
  console.log('🚀 INSURANCE QUOTE AUTOMATION - AIA & ASTERON');
  console.log('='.repeat(50));
  console.log(`\nClient: ${TEST_USER.firstName} ${TEST_USER.lastName}`);
  console.log(`DOB: ${TEST_USER.dateOfBirth} | Gender: ${TEST_USER.gender} | Smoker: ${TEST_USER.smokerStatus}`);
  console.log(`\nCoverage: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()} Life | $${COVERAGE_OPTIONS.expensesCover.toLocaleString()} Expenses`);
  console.log(`Existing: ${COVERAGE_OPTIONS.existingCoverType} - $${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  let aiaResult, asteronResult;

  try {
    aiaResult = await runAIAQuote(page);
    asteronResult = await runAsteronQuote(page);
  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: 'screenshots/error-aia-asteron.png', fullPage: true });
  }

  await browser.close();

  // Final Summary
  console.log('\n' + '='.repeat(60));
  console.log('QUOTE COMPARISON - AIA & ASTERON');
  console.log('='.repeat(60));

  console.log('\n┌───────────────────┬────────────────────┐');
  console.log('│ Carrier           │ Monthly Premium    │');
  console.log('├───────────────────┼────────────────────┤');
  console.log(`│ AIA               │ ${(aiaResult?.premium || 'N/A').toString().substring(0, 18).padEnd(18)} │`);
  console.log(`│ Asteron Life      │ ${(asteronResult?.premium || 'N/A').toString().substring(0, 18).padEnd(18)} │`);
  console.log('└───────────────────┴────────────────────┘');

  console.log('\n✅ Screenshots saved to ./screenshots/');
}

main().catch(console.error);
