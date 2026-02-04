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

async function setSliderValue(page: Page, sliderSelector: string, targetValue: number) {
  const slider = page.locator(sliderSelector);
  if (await slider.count() > 0) {
    // Get min/max values
    const min = parseFloat(await slider.getAttribute('min') || '0');
    const max = parseFloat(await slider.getAttribute('max') || '1000000');

    // Calculate percentage position
    const percentage = ((targetValue - min) / (max - min)) * 100;

    // Set value directly via JavaScript
    await slider.evaluate((el: HTMLInputElement, val: number) => {
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, targetValue);

    console.log(`   Set slider to ${targetValue} (${percentage.toFixed(0)}%)`);
    await delay(300);
  }
}

async function runChubbLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('CHUBB LIFE QUOTE - CUSTOM COVERAGE');
  console.log('='.repeat(60));
  console.log('Coverage requested:');
  console.log(`  - Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  console.log(`  - Expenses Cover: $${COVERAGE_OPTIONS.expensesCover.toLocaleString()}`);
  console.log(`  - Has Existing Cover: Yes - ${COVERAGE_OPTIONS.existingCoverType} ($${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()})`);

  await page.goto('https://health-quote-explorer.lovable.app/chubb');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Personal Information
  console.log('\n📝 Step 1: Personal Information');
  await page.fill('#firstName', TEST_USER.firstName);
  await page.fill('#lastName', TEST_USER.lastName);
  await page.fill('#dob', TEST_USER.dateOfBirth);
  await page.click('label[for="gender-male"]');
  await page.click('label[for="non-smoker"]');
  console.log('✅ Filled personal info');

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);
  await page.screenshot({ path: 'screenshots/chubb-custom-step1.png', fullPage: true });

  // Step 2: Coverage Selection
  console.log('\n📝 Step 2: Coverage Selection');

  // Look for the page content to understand the structure
  const pageContent = await page.locator('body').innerText();
  console.log('Finding coverage controls...');

  // Try to find and set Life Cover slider
  const lifeSlider = page.locator('input[type="range"]').first();
  if (await lifeSlider.count() > 0) {
    console.log('   Setting Life Cover...');
    await setSliderValue(page, 'input[type="range"]:nth-of-type(1)', COVERAGE_OPTIONS.lifeCover);
  }

  // Look for Life Cover input field as alternative
  const lifeCoverInput = page.locator('input[type="number"]').first();
  if (await lifeCoverInput.count() > 0) {
    await lifeCoverInput.fill(String(COVERAGE_OPTIONS.lifeCover));
  }

  // Try to find Expenses Cover section and set it
  // First scroll to see all options
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await delay(500);

  // Find all range sliders
  const allSliders = await page.locator('input[type="range"]').all();
  console.log(`   Found ${allSliders.length} sliders`);

  if (allSliders.length >= 1) {
    // First slider is typically Life Cover
    await allSliders[0].evaluate((el: HTMLInputElement, val: number) => {
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, COVERAGE_OPTIONS.lifeCover);
    console.log(`   ✅ Life Cover set to $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  }

  if (allSliders.length >= 3) {
    // Third slider is typically Expenses Cover
    await allSliders[2].evaluate((el: HTMLInputElement, val: number) => {
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, COVERAGE_OPTIONS.expensesCover);
    console.log(`   ✅ Expenses Cover set to $${COVERAGE_OPTIONS.expensesCover.toLocaleString()}`);
  }

  await delay(500);
  await page.screenshot({ path: 'screenshots/chubb-custom-step2.png', fullPage: true });

  // Click Continue
  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 3: Existing Cover
  console.log('\n📝 Step 3: Existing Cover');

  // Select "Yes, I have existing cover"
  const yesExistingCover = page.locator('label:has-text("Yes, I have existing cover")');
  if (await yesExistingCover.count() > 0) {
    await yesExistingCover.click();
    await delay(500);
    console.log('   ✅ Selected: Yes, I have existing cover');

    // Look for input fields to fill existing cover details
    const existingCoverInputs = await page.locator('input[type="text"], input[type="number"], textarea').all();
    for (const input of existingCoverInputs) {
      const placeholder = await input.getAttribute('placeholder');
      const id = await input.getAttribute('id');
      const name = await input.getAttribute('name');

      // Try to fill based on context
      if (placeholder?.toLowerCase().includes('type') || id?.toLowerCase().includes('type') || name?.toLowerCase().includes('type')) {
        await input.fill(COVERAGE_OPTIONS.existingCoverType);
        console.log(`   ✅ Filled cover type: ${COVERAGE_OPTIONS.existingCoverType}`);
      } else if (placeholder?.toLowerCase().includes('amount') || id?.toLowerCase().includes('amount') || name?.toLowerCase().includes('amount')) {
        await input.fill(String(COVERAGE_OPTIONS.existingCoverAmount));
        console.log(`   ✅ Filled cover amount: $${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()}`);
      }
    }
  }

  await page.screenshot({ path: 'screenshots/chubb-custom-step3.png', fullPage: true });

  // Click Get My Quote
  const getQuoteBtn = page.locator('button:has-text("Get My Quote")');
  if (await getQuoteBtn.count() > 0) {
    await getQuoteBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(2000);
  }

  // Step 4: Results
  console.log('\n💰 Step 4: Quote Results');
  await page.screenshot({ path: 'screenshots/chubb-custom-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  console.log('\n--- Quote Result ---');

  // Extract premium
  const premiumMatch = resultText.match(/\$[\d,]+\.?\d*/g);
  const monthlyMatch = resultText.match(/(\$[\d,]+\.?\d*)\s*(?:per month|\/month|monthly)/i);

  if (monthlyMatch) {
    console.log(`Monthly Premium: ${monthlyMatch[1]}`);
  }

  // Extract quote reference
  const refMatch = resultText.match(/(?:Quote Reference|Reference)[:\s]*([A-Z0-9-]+)/i);
  if (refMatch) {
    console.log(`Quote Reference: ${refMatch[1]}`);
  }

  // Print relevant excerpt
  const lines = resultText.split('\n').filter(l => l.trim());
  const premiumIndex = lines.findIndex(l => l.includes('Premium') || l.includes('$'));
  if (premiumIndex >= 0) {
    console.log('\nQuote Details:');
    lines.slice(Math.max(0, premiumIndex - 2), premiumIndex + 10).forEach(l => {
      if (l.trim()) console.log(`  ${l.trim()}`);
    });
  }

  return { carrier: 'Chubb Life', premiums: premiumMatch, resultText };
}

async function runPartnersLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('PARTNERS LIFE QUOTE - CUSTOM COVERAGE');
  console.log('='.repeat(60));
  console.log('Coverage requested:');
  console.log(`  - Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);

  await page.goto('https://health-quote-explorer.lovable.app/partners');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Click Get Started
  await page.click('button:has-text("Get Started")');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Your Details
  console.log('\n📝 Step 1: Your Details');
  await page.fill('#firstName', TEST_USER.firstName);
  await page.fill('#lastName', TEST_USER.lastName);
  await page.fill('#email', TEST_USER.email);
  await page.fill('#phone', TEST_USER.phone);
  await page.fill('#dob', TEST_USER.dateOfBirth);

  // Select gender
  const maleBtn = page.locator('button:has-text("Male")').first();
  if (await maleBtn.count() > 0) {
    await maleBtn.click();
  }

  // Select non-smoker
  const noSmokerBtn = page.locator('button:has-text("No")').first();
  if (await noSmokerBtn.count() > 0) {
    await noSmokerBtn.click();
  }

  console.log('✅ Filled personal info');
  await page.screenshot({ path: 'screenshots/partners-custom-step1.png', fullPage: true });

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Cover Options
  console.log('\n📝 Step 2: Cover Options');

  // Try to find and set Life Cover amount
  const coverInput = page.locator('input[type="number"], input[inputmode="numeric"]').first();
  if (await coverInput.count() > 0) {
    await coverInput.fill(String(COVERAGE_OPTIONS.lifeCover));
    console.log(`   ✅ Life Cover set to $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  }

  // Find sliders and set values
  const sliders = await page.locator('input[type="range"]').all();
  if (sliders.length > 0) {
    await sliders[0].evaluate((el: HTMLInputElement, val: number) => {
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, COVERAGE_OPTIONS.lifeCover);
    console.log(`   ✅ Set slider to $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  }

  await page.screenshot({ path: 'screenshots/partners-custom-step2.png', fullPage: true });

  // Click Get Quote
  const getQuoteBtn = page.locator('button:has-text("Get Quote")');
  if (await getQuoteBtn.count() > 0) {
    await getQuoteBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(2000);
  }

  // Step 3: Results
  console.log('\n💰 Step 3: Quote Results');
  await page.screenshot({ path: 'screenshots/partners-custom-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  const premiumMatch = resultText.match(/\$[\d,]+\.?\d*/g);
  const monthlyMatch = resultText.match(/(\$[\d,]+\.?\d*)\s*(?:per month|\/month|monthly)/i);

  if (monthlyMatch) {
    console.log(`Monthly Premium: ${monthlyMatch[1]}`);
  }

  return { carrier: 'Partners Life', premiums: premiumMatch, resultText };
}

async function main() {
  console.log('🚀 Starting Custom Insurance Quote Test');
  console.log('\nTest User:', TEST_USER.firstName, TEST_USER.lastName);
  console.log('DOB:', TEST_USER.dateOfBirth);
  console.log('Gender:', TEST_USER.gender);
  console.log('Smoker:', TEST_USER.smokerStatus);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const results: any[] = [];

  try {
    const chubbResult = await runChubbLifeQuote(page);
    results.push(chubbResult);

    const partnersResult = await runPartnersLifeQuote(page);
    results.push(partnersResult);

  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: 'screenshots/error-custom.png', fullPage: true });
  }

  await browser.close();

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('QUOTE COMPARISON SUMMARY');
  console.log('='.repeat(60));
  console.log(`\nCoverage: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()} Life Cover`);
  console.log(`          $${COVERAGE_OPTIONS.expensesCover.toLocaleString()} Expenses Cover (Chubb only)`);
  console.log(`Existing Cover: ${COVERAGE_OPTIONS.existingCoverType} - $${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()}`);

  results.forEach(r => {
    console.log(`\n${r.carrier}:`);
    if (r.premiums) {
      console.log(`  Amounts found: ${r.premiums.slice(0, 5).join(', ')}`);
    }
  });

  console.log('\n✅ Test complete! Check screenshots folder.');
}

main().catch(console.error);
