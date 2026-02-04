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

const COVERAGE = {
  lifeCover: 400000,
  criticalIllness: 150000,
};

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function setSliderByText(page: Page, labelText: string, targetValue: number, min: number, max: number) {
  // Find the card containing this label
  const card = page.locator(`div:has(h3:has-text("${labelText}")), div:has(strong:has-text("${labelText}"))`).first();

  if (await card.count() === 0) {
    console.log(`   ⚠️ Could not find card for ${labelText}`);
    return false;
  }

  // Find the slider track within the card (the horizontal bar)
  const sliderThumb = card.locator('[role="slider"]');

  if (await sliderThumb.count() > 0) {
    // Get the parent track element
    const track = card.locator('span[data-orientation="horizontal"]').first();
    const trackBox = await track.boundingBox();

    if (trackBox) {
      const percentage = (targetValue - min) / (max - min);
      const targetX = trackBox.x + trackBox.width * percentage;
      const targetY = trackBox.y + trackBox.height / 2;

      await page.mouse.click(targetX, targetY);
      await delay(200);
      console.log(`   ✅ ${labelText}: $${targetValue.toLocaleString()}`);
      return true;
    }
  }

  console.log(`   ⚠️ Could not set slider for ${labelText}`);
  return false;
}

async function runChubbQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('CHUBB LIFE - $400k Life / $150k Critical Illness');
  console.log('='.repeat(60));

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

  // Use JavaScript to set slider values directly
  await page.evaluate(({ lifeCover, criticalIllness }) => {
    const sliders = document.querySelectorAll('[role="slider"]');

    sliders.forEach((slider) => {
      const card = slider.closest('.rounded-lg');
      const cardText = card?.textContent || '';

      if (cardText.includes('Life Cover') && !cardText.includes('Critical')) {
        // Life Cover: $100k - $2M
        slider.setAttribute('aria-valuenow', String(lifeCover));

        // Find and update the display value
        const display = card?.querySelector('.text-primary, .text-2xl');
        if (display) {
          display.textContent = `$${lifeCover.toLocaleString()}`;
        }
      } else if (cardText.includes('Critical Illness')) {
        // Critical Illness: $25k - $500k
        slider.setAttribute('aria-valuenow', String(criticalIllness));

        const display = card?.querySelector('.text-primary, .text-2xl');
        if (display) {
          display.textContent = `$${criticalIllness.toLocaleString()}`;
        }
      }
    });
  }, { lifeCover: COVERAGE.lifeCover, criticalIllness: COVERAGE.criticalIllness });

  // Click on slider tracks to trigger updates
  const cards = await page.locator('.rounded-lg').all();
  for (const card of cards) {
    const text = await card.textContent();

    if (text?.includes('Life Cover') && !text?.includes('Critical')) {
      const track = card.locator('span[data-orientation="horizontal"], [class*="h-2"]').first();
      const box = await track.boundingBox().catch(() => null);
      if (box) {
        // Life Cover: $100k-$2M, target $400k = (400k-100k)/(2M-100k) = 15.8%
        const pct = (COVERAGE.lifeCover - 100000) / (2000000 - 100000);
        await page.mouse.click(box.x + box.width * pct, box.y + box.height / 2);
        console.log(`   ✅ Life Cover: $${COVERAGE.lifeCover.toLocaleString()}`);
        await delay(300);
      }
    } else if (text?.includes('Critical Illness')) {
      const track = card.locator('span[data-orientation="horizontal"], [class*="h-2"]').first();
      const box = await track.boundingBox().catch(() => null);
      if (box) {
        // Critical Illness: $25k-$500k, target $150k = (150k-25k)/(500k-25k) = 26.3%
        const pct = (COVERAGE.criticalIllness - 25000) / (500000 - 25000);
        await page.mouse.click(box.x + box.width * pct, box.y + box.height / 2);
        console.log(`   ✅ Critical Illness: $${COVERAGE.criticalIllness.toLocaleString()}`);
        await delay(300);
      }
    }
  }

  await page.screenshot({ path: 'screenshots/chubb-400k-step2-set.png', fullPage: true });

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 3: Existing Cover
  console.log('\n📝 Step 3: Existing Cover');
  await page.click('label:has-text("No, I don\'t have existing cover")');
  await delay(500);
  console.log('   ✅ No existing cover');

  await page.click('button:has-text("Get My Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Step 4: Results
  console.log('\n💰 Quote Results');
  await page.screenshot({ path: 'screenshots/chubb-400k-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();
  const premiumMatch = resultText.match(/\$([\d,]+\.?\d*)\s*per month/i);
  const refMatch = resultText.match(/CHB-[\d-]+/);

  console.log('\n   ┌─────────────────────────────────────┐');
  console.log('   │         CHUBB LIFE QUOTE           │');
  console.log('   ├─────────────────────────────────────┤');
  if (premiumMatch) {
    console.log(`   │ Monthly Premium: ${premiumMatch[0].padEnd(18)} │`);
  }
  if (refMatch) {
    console.log(`   │ Reference: ${refMatch[0].padEnd(24)} │`);
  }
  console.log('   └─────────────────────────────────────┘');

  return { carrier: 'Chubb Life', premium: premiumMatch?.[0], reference: refMatch?.[0] };
}

async function runPartnersQuote(page: Page) {
  console.log('\n' + '='.repeat(60));
  console.log('PARTNERS LIFE - $400k Life / $150k Critical Illness');
  console.log('='.repeat(60));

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

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Cover Options - First select the cover types by clicking checkboxes
  console.log('\n📝 Step 2: Cover Options');
  await page.screenshot({ path: 'screenshots/partners-400k-step2.png', fullPage: true });

  // Click on Life Cover checkbox/card to select it
  const lifeCoverCard = page.locator('text=Life Cover').first();
  if (await lifeCoverCard.count() > 0) {
    await lifeCoverCard.click();
    await delay(500);
    console.log('   ✅ Selected: Life Cover');
  }

  // Click on Trauma Cover checkbox/card to select it
  const traumaCoverCard = page.locator('text=Trauma Cover').first();
  if (await traumaCoverCard.count() > 0) {
    await traumaCoverCard.click();
    await delay(500);
    console.log('   ✅ Selected: Trauma Cover');
  }

  await delay(1000);

  // Fill inputs using Playwright's fill method which clears first
  const allVisibleInputs = page.locator('input:visible');
  const inputCount = await allVisibleInputs.count();

  if (inputCount >= 1) {
    // First visible input is Life Cover
    const firstInput = allVisibleInputs.nth(0);
    await firstInput.click({ clickCount: 3 }); // Triple-click to select all
    await delay(100);
    await firstInput.fill(String(COVERAGE.lifeCover));
    console.log(`   ✅ Life Cover Amount: $${COVERAGE.lifeCover.toLocaleString()}`);
    await delay(300);
  }

  if (inputCount >= 2) {
    // Second visible input is Trauma Cover
    const secondInput = allVisibleInputs.nth(1);
    await secondInput.click({ clickCount: 3 }); // Triple-click to select all
    await delay(100);
    await secondInput.fill(String(COVERAGE.criticalIllness));
    console.log(`   ✅ Trauma Cover Amount: $${COVERAGE.criticalIllness.toLocaleString()}`);
    await delay(300);
  }

  await page.screenshot({ path: 'screenshots/partners-400k-step2-set.png', fullPage: true });

  await page.click('button:has-text("Get Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Step 3: Results
  console.log('\n💰 Quote Results');
  await page.screenshot({ path: 'screenshots/partners-400k-result.png', fullPage: true });

  const resultText = await page.locator('body').innerText();

  // Try multiple regex patterns to extract premium
  let premiumMatch = resultText.match(/\$[\d,]+\.?\d*\s*per month/i);
  if (!premiumMatch) {
    // Try extracting from "Estimated monthly premium" followed by amount
    const amountMatch = resultText.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);
    if (amountMatch) {
      premiumMatch = [amountMatch[1] + ' per month'];
    }
  }

  console.log('\n   ┌─────────────────────────────────────┐');
  console.log('   │       PARTNERS LIFE QUOTE          │');
  console.log('   ├─────────────────────────────────────┤');
  if (premiumMatch) {
    console.log(`   │ Monthly Premium: ${premiumMatch[0].padEnd(18)} │`);
  } else {
    // Extract any dollar amounts as fallback
    const dollarAmounts = resultText.match(/\$[\d,]+\.?\d*/g);
    if (dollarAmounts && dollarAmounts.length > 0) {
      console.log(`   │ Amount found: ${dollarAmounts[0].padEnd(20)} │`);
      premiumMatch = [dollarAmounts[0] + ' per month'];
    }
  }
  console.log('   └─────────────────────────────────────┘');

  return { carrier: 'Partners Life', premium: premiumMatch?.[0] };
}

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

  let chubbResult, partnersResult;

  try {
    chubbResult = await runChubbQuote(page);
    partnersResult = await runPartnersQuote(page);
  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: 'screenshots/error-400k.png', fullPage: true });
  }

  await browser.close();

  // Final Comparison
  console.log('\n' + '═'.repeat(60));
  console.log('              FINAL QUOTE COMPARISON');
  console.log('═'.repeat(60));
  console.log(`\nCoverage: $${COVERAGE.lifeCover.toLocaleString()} Life | $${COVERAGE.criticalIllness.toLocaleString()} Critical Illness`);

  console.log('\n┌───────────────────┬────────────────────┐');
  console.log('│ Carrier           │ Monthly Premium    │');
  console.log('├───────────────────┼────────────────────┤');
  console.log(`│ Chubb Life        │ ${(chubbResult?.premium || 'N/A').toString().substring(0,18).padEnd(18)} │`);
  console.log(`│ Partners Life     │ ${(partnersResult?.premium || 'N/A').toString().substring(0,18).padEnd(18)} │`);
  console.log('└───────────────────┴────────────────────┘');

  const chubbNum = parseFloat((chubbResult?.premium || '0').replace(/[^\d.]/g, ''));
  const partnersNum = parseFloat((partnersResult?.premium || '0').replace(/[^\d.]/g, ''));

  if (chubbNum && partnersNum) {
    const diff = Math.abs(chubbNum - partnersNum);
    const cheaper = chubbNum < partnersNum ? 'Chubb Life' : 'Partners Life';
    console.log(`\n💡 ${cheaper} is $${diff.toFixed(2)} cheaper per month`);
  }

  console.log('\n✅ Screenshots saved to ./screenshots/');
}

main().catch(console.error);
