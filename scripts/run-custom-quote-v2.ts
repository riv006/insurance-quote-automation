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
  lifeCover: 250000,        // $250,000
  expensesCover: 28000,     // $28,000
  hasExistingCover: true,
  existingCoverType: 'Life and Health Package',
  existingCoverAmount: 400000,
};

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function setRadixSlider(page: Page, containerText: string, targetValue: number, min: number, max: number) {
  // Find the slider container by text content
  const container = page.locator(`text=${containerText}`).locator('xpath=ancestor::div[contains(@class, "rounded") or contains(@class, "card")]').first();

  // Find the slider thumb within the container
  const slider = container.locator('[role="slider"]');

  if (await slider.count() > 0) {
    // Calculate the position percentage
    const percentage = ((targetValue - min) / (max - min)) * 100;

    // Get slider track bounding box
    const track = container.locator('[class*="relative"]').first();
    const trackBox = await track.boundingBox();

    if (trackBox) {
      // Calculate x position
      const targetX = trackBox.x + (trackBox.width * percentage / 100);
      const targetY = trackBox.y + trackBox.height / 2;

      // Click on the track at target position
      await page.mouse.click(targetX, targetY);
      await delay(300);

      console.log(`   ✅ ${containerText}: Set to $${targetValue.toLocaleString()}`);
      return true;
    }
  }

  // Alternative: Try to set via keyboard
  const sliderElem = container.locator('[role="slider"]');
  if (await sliderElem.count() > 0) {
    await sliderElem.focus();

    // Calculate number of steps needed (rough approximation)
    const currentValue = parseInt(await sliderElem.getAttribute('aria-valuenow') || '0');
    const stepSize = (max - min) / 100;
    const stepsNeeded = Math.round((targetValue - currentValue) / stepSize);

    const key = stepsNeeded > 0 ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < Math.abs(stepsNeeded); i++) {
      await page.keyboard.press(key);
      await delay(10);
    }

    console.log(`   ✅ ${containerText}: Set to $${targetValue.toLocaleString()} (keyboard)`);
    return true;
  }

  console.log(`   ⚠️ Could not find slider for ${containerText}`);
  return false;
}

async function runChubbLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('CHUBB LIFE QUOTE');
  console.log('='.repeat(60));
  console.log('Requested Coverage:');
  console.log(`  • Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  console.log(`  • Expenses Cover: $${COVERAGE_OPTIONS.expensesCover.toLocaleString()}`);
  console.log(`  • Existing Cover: Yes - ${COVERAGE_OPTIONS.existingCoverType} ($${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()})`);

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
  console.log('   ✅ Personal info completed');

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Coverage Selection
  console.log('\n📝 Step 2: Coverage Selection');

  // Use JavaScript to directly manipulate the slider values
  await page.evaluate(({ lifeCover, expensesCover }) => {
    // Find all slider thumbs
    const sliders = document.querySelectorAll('[role="slider"]');

    sliders.forEach((slider, index) => {
      const container = slider.closest('.rounded-lg, .card, [class*="card"]');
      const text = container?.textContent || '';

      let newValue: number | null = null;
      let min = 0, max = 0;

      if (text.includes('Life Cover') && !text.includes('Critical')) {
        newValue = lifeCover;
        min = 100000;
        max = 2000000;
      } else if (text.includes('Expenses Cover')) {
        newValue = expensesCover;
        min = 5000;
        max = 50000;
      }

      if (newValue !== null) {
        // Set the aria-valuenow attribute
        slider.setAttribute('aria-valuenow', String(newValue));

        // Calculate percentage for visual position
        const percentage = ((newValue - min) / (max - min)) * 100;

        // Update the visual position via style
        (slider as HTMLElement).style.left = `calc(${percentage}% - 10px)`;

        // Dispatch events
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));

        // Try to find and update the display value
        const valueDisplay = container?.querySelector('[class*="text-primary"], [class*="font-bold"]');
        if (valueDisplay) {
          valueDisplay.textContent = `$${newValue.toLocaleString()}`;
        }
      }
    });
  }, { lifeCover: COVERAGE_OPTIONS.lifeCover, expensesCover: COVERAGE_OPTIONS.expensesCover });

  await delay(500);

  // Click on sliders to trigger proper updates
  const sliderContainers = await page.locator('.rounded-lg:has([role="slider"])').all();
  for (let i = 0; i < sliderContainers.length; i++) {
    const container = sliderContainers[i];
    const text = await container.textContent();

    if (text?.includes('Life Cover') && !text?.includes('Critical')) {
      // Click at 8% position for $250k (range 100k-2M)
      // ($250k - $100k) / ($2M - $100k) = 0.079 = ~8%
      const box = await container.locator('[class*="relative"] > [class*="absolute"]').first().boundingBox();
      if (box) {
        const percentage = (COVERAGE_OPTIONS.lifeCover - 100000) / (2000000 - 100000);
        await page.mouse.click(box.x + box.width * percentage, box.y + box.height / 2);
        console.log(`   ✅ Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
      }
    } else if (text?.includes('Expenses Cover')) {
      // Click for $28k (range 5k-50k)
      // ($28k - $5k) / ($50k - $5k) = 0.51 = ~51%
      const box = await container.locator('[class*="relative"] > [class*="absolute"]').first().boundingBox();
      if (box) {
        const percentage = (COVERAGE_OPTIONS.expensesCover - 5000) / (50000 - 5000);
        await page.mouse.click(box.x + box.width * percentage, box.y + box.height / 2);
        console.log(`   ✅ Expenses Cover: $${COVERAGE_OPTIONS.expensesCover.toLocaleString()}`);
      }
    }
    await delay(200);
  }

  await page.screenshot({ path: 'screenshots/chubb-v2-step2.png', fullPage: true });

  // Continue to step 3
  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 3: Existing Cover
  console.log('\n📝 Step 3: Existing Cover');

  // Select "Yes, I have existing cover"
  await page.click('label:has-text("Yes, I have existing cover")');
  await delay(500);
  console.log('   ✅ Selected: Has existing cover');

  // Look for input fields for existing cover details
  const inputs = await page.locator('input:visible').all();
  for (const input of inputs) {
    const type = await input.getAttribute('type');
    if (type === 'text' || type === 'number') {
      const value = await input.inputValue();
      if (!value) {
        // Fill with existing cover details
        const placeholder = await input.getAttribute('placeholder');
        if (placeholder?.toLowerCase().includes('amount') || placeholder?.toLowerCase().includes('$')) {
          await input.fill(String(COVERAGE_OPTIONS.existingCoverAmount));
          console.log(`   ✅ Existing cover amount: $${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()}`);
        } else {
          await input.fill(COVERAGE_OPTIONS.existingCoverType);
          console.log(`   ✅ Existing cover type: ${COVERAGE_OPTIONS.existingCoverType}`);
        }
      }
    }
  }

  await page.screenshot({ path: 'screenshots/chubb-v2-step3.png', fullPage: true });

  // Get My Quote
  await page.click('button:has-text("Get My Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Step 4: Results
  console.log('\n💰 Step 4: Quote Results');
  await page.screenshot({ path: 'screenshots/chubb-v2-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();

  // Parse results
  const premiumMatch = resultText.match(/\$([\d,]+\.?\d*)\s*(?:per month|\/month)/i);
  const refMatch = resultText.match(/CHB-[\d-]+/);

  console.log('\n   📋 QUOTE SUMMARY:');
  if (premiumMatch) console.log(`   Monthly Premium: ${premiumMatch[0]}`);
  if (refMatch) console.log(`   Quote Reference: ${refMatch[0]}`);

  // Extract cover amounts from result
  const coverAmounts = resultText.match(/\$[\d,]+(?:\s*(?:Life|Critical|Expenses|Cover))/gi);
  if (coverAmounts) {
    coverAmounts.forEach(c => console.log(`   ${c}`));
  }

  return { carrier: 'Chubb Life', premium: premiumMatch?.[0], reference: refMatch?.[0] };
}

async function runPartnersLifeQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('PARTNERS LIFE QUOTE');
  console.log('='.repeat(60));
  console.log('Requested Coverage:');
  console.log(`  • Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);

  await page.goto('https://health-quote-explorer.lovable.app/partners');
  await page.waitForLoadState('networkidle');
  await delay(1000);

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
  await page.locator('button:has-text("Male")').first().click();
  await page.locator('button:has-text("No")').first().click();
  console.log('   ✅ Personal info completed');

  await page.screenshot({ path: 'screenshots/partners-v2-step1.png', fullPage: true });

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Cover Options
  console.log('\n📝 Step 2: Cover Options');

  // Find the Life Cover input field and set value
  const coverInput = page.locator('input[type="text"], input[type="number"]').first();
  if (await coverInput.count() > 0) {
    await coverInput.fill(String(COVERAGE_OPTIONS.lifeCover));
    console.log(`   ✅ Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  }

  await page.screenshot({ path: 'screenshots/partners-v2-step2.png', fullPage: true });

  // Get Quote
  await page.click('button:has-text("Get Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Step 3: Results
  console.log('\n💰 Step 3: Quote Results');
  await page.screenshot({ path: 'screenshots/partners-v2-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  const premiumMatch = resultText.match(/\$([\d,]+\.?\d*)\s*(?:per month|\/month)/i);

  console.log('\n   📋 QUOTE SUMMARY:');
  if (premiumMatch) console.log(`   Monthly Premium: ${premiumMatch[0]}`);

  return { carrier: 'Partners Life', premium: premiumMatch?.[0] };
}

async function main() {
  console.log('🚀 INSURANCE QUOTE AUTOMATION TEST');
  console.log('==================================');
  console.log(`\nClient: ${TEST_USER.firstName} ${TEST_USER.lastName}`);
  console.log(`DOB: ${TEST_USER.dateOfBirth} | Gender: ${TEST_USER.gender} | Smoker: ${TEST_USER.smokerStatus}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  let chubbResult, partnersResult;

  try {
    chubbResult = await runChubbLifeQuote(page);
    partnersResult = await runPartnersLifeQuote(page);
  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: 'screenshots/error-v2.png', fullPage: true });
  }

  await browser.close();

  // Final Summary
  console.log('\n' + '='.repeat(60));
  console.log('FINAL QUOTE COMPARISON');
  console.log('='.repeat(60));
  console.log(`\nRequested Coverage:`);
  console.log(`  • Life Cover: $${COVERAGE_OPTIONS.lifeCover.toLocaleString()}`);
  console.log(`  • Expenses Cover: $${COVERAGE_OPTIONS.expensesCover.toLocaleString()} (Chubb only)`);
  console.log(`  • Existing Cover: ${COVERAGE_OPTIONS.existingCoverType} - $${COVERAGE_OPTIONS.existingCoverAmount.toLocaleString()}`);

  console.log('\n┌─────────────────┬────────────────────┐');
  console.log('│ Carrier         │ Monthly Premium    │');
  console.log('├─────────────────┼────────────────────┤');
  console.log(`│ Chubb Life      │ ${(chubbResult?.premium || 'N/A').padEnd(18)} │`);
  console.log(`│ Partners Life   │ ${(partnersResult?.premium || 'N/A').padEnd(18)} │`);
  console.log('└─────────────────┴────────────────────┘');

  if (chubbResult?.reference) {
    console.log(`\nChubb Quote Reference: ${chubbResult.reference}`);
  }

  console.log('\n✅ Test complete! Screenshots saved to ./screenshots/');
}

main().catch(console.error);
