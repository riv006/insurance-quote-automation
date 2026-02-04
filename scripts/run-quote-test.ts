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

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runChubbLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('CHUBB LIFE QUOTE TEST');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/chubb');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Personal Information
  console.log('\n📝 Step 1: Personal Information');
  await page.fill('#firstName', TEST_USER.firstName);
  await page.fill('#lastName', TEST_USER.lastName);
  await page.fill('#dob', TEST_USER.dateOfBirth);

  // Select gender (click the label, not the hidden radio)
  if (TEST_USER.gender === 'male') {
    await page.click('label[for="gender-male"]');
  } else {
    await page.click('label[for="gender-female"]');
  }

  // Select smoker status (click the label)
  if (TEST_USER.smokerStatus === 'non-smoker') {
    await page.click('label[for="non-smoker"]');
  } else {
    await page.click('label[for="smoker-yes"]');
  }

  await page.screenshot({ path: 'screenshots/chubb-step1.png', fullPage: true });
  console.log('✅ Filled personal info');

  // Click Continue
  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Check what's next
  console.log('\n📝 Step 2: Checking next step...');
  const step2Text = await page.locator('body').innerText();
  console.log('Page content preview:', step2Text.substring(0, 500));
  await page.screenshot({ path: 'screenshots/chubb-step2.png', fullPage: true });

  // Step 2: Coverage selection - click Continue
  console.log('\n📝 Step 2: Coverage Selection');
  const step2Continue = page.locator('button:has-text("Continue")');
  if (await step2Continue.count() > 0) {
    await step2Continue.click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }
  await page.screenshot({ path: 'screenshots/chubb-step3.png', fullPage: true });

  // Step 3: Existing Cover - select "No" and click Get My Quote
  console.log('\n📝 Step 3: Existing Cover');
  const noExistingCover = page.locator('label:has-text("No, I don\'t have existing cover")');
  if (await noExistingCover.count() > 0) {
    await noExistingCover.click();
    await delay(500);
  }

  const getQuoteBtn = page.locator('button:has-text("Get My Quote")');
  if (await getQuoteBtn.count() > 0) {
    await getQuoteBtn.click();
    await page.waitForLoadState('networkidle');
    await delay(2000);
  }
  await page.screenshot({ path: 'screenshots/chubb-step4.png', fullPage: true });

  // Extract quote result
  console.log('\n💰 Extracting quote...');
  const pageText = await page.locator('body').innerText();
  console.log('Final page content:', pageText.substring(0, 1000));

  // Look for premium amounts
  const premiumMatch = pageText.match(/\$[\d,]+\.?\d*/g);
  if (premiumMatch) {
    console.log('Found premium values:', premiumMatch);
  }

  await page.screenshot({ path: 'screenshots/chubb-result.png', fullPage: true });

  return { carrier: 'Chubb Life', pageText, premiums: premiumMatch };
}

async function runPartnersLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('PARTNERS LIFE QUOTE TEST');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/partners');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Click Get Started
  console.log('\n📝 Clicking Get Started...');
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

  // Select gender (click Male or Female button)
  const genderBtn = page.locator(`button:has-text("${TEST_USER.gender === 'male' ? 'Male' : 'Female'}")`);
  if (await genderBtn.count() > 0) {
    await genderBtn.first().click();
  }

  // Select smoker status
  const smokerBtn = page.locator(`button:has-text("${TEST_USER.smokerStatus === 'non-smoker' ? 'No' : 'Yes'}")`);
  if (await smokerBtn.count() > 0) {
    await smokerBtn.first().click();
  }

  await page.screenshot({ path: 'screenshots/partners-step1.png', fullPage: true });
  console.log('✅ Filled personal info');

  // Click Continue
  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Cover Options
  console.log('\n📝 Step 2: Cover Options');
  const step2Text = await page.locator('body').innerText();
  console.log('Page content preview:', step2Text.substring(0, 500));
  await page.screenshot({ path: 'screenshots/partners-step2.png', fullPage: true });

  // Fill any cover options
  const sliders = await page.locator('input[type="range"]').all();
  for (const slider of sliders) {
    await slider.fill('500000');
  }

  // Look for Continue/Get Quote button
  const nextBtn = page.locator('button:has-text("Continue"), button:has-text("Get Quote"), button:has-text("Calculate")');
  if (await nextBtn.count() > 0) {
    await nextBtn.first().click();
    await page.waitForLoadState('networkidle');
    await delay(1500);
  }

  // Step 3: Your Quote
  console.log('\n📝 Step 3: Your Quote');
  await page.screenshot({ path: 'screenshots/partners-step3.png', fullPage: true });

  // Extract quote result
  console.log('\n💰 Extracting quote...');
  const pageText = await page.locator('body').innerText();
  console.log('Final page content:', pageText.substring(0, 1000));

  // Look for premium amounts
  const premiumMatch = pageText.match(/\$[\d,]+\.?\d*/g);
  if (premiumMatch) {
    console.log('Found premium values:', premiumMatch);
  }

  await page.screenshot({ path: 'screenshots/partners-result.png', fullPage: true });

  return { carrier: 'Partners Life', pageText, premiums: premiumMatch };
}

async function main() {
  console.log('🚀 Starting Insurance Quote Test');
  console.log('Test User:', TEST_USER);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const results: any[] = [];

  try {
    // Run Chubb Life quote
    const chubbResult = await runChubbLifeQuote(page);
    results.push(chubbResult);

    // Run Partners Life quote
    const partnersResult = await runPartnersLifeQuote(page);
    results.push(partnersResult);

  } catch (error) {
    console.error('Error during quote test:', error);
    await page.screenshot({ path: 'screenshots/error.png', fullPage: true });
  }

  await browser.close();

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('QUOTE TEST SUMMARY');
  console.log('='.repeat(60));
  results.forEach(r => {
    console.log(`\n${r.carrier}:`);
    console.log(`  Premiums found: ${r.premiums?.join(', ') || 'None'}`);
  });

  console.log('\n✅ Test complete! Check screenshots folder for visual results.');
}

main().catch(console.error);
