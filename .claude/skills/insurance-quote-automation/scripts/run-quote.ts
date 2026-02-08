#!/usr/bin/env npx tsx
/**
 * Insurance Quote CLI Runner
 *
 * Usage:
 *   npx tsx run-quote.ts --carriers chubb,partners --life-cover 400000 --critical-illness 150000
 *   npx tsx run-quote.ts --carriers chubb --life-cover 250000
 *   npx tsx run-quote.ts --help
 */

import { chromium, Page } from 'playwright';

// ============================================
// CLI ARGUMENT PARSING
// ============================================

interface QuoteArgs {
  carriers: string[];
  lifeCover: number;
  criticalIllness: number;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'male' | 'female';
  smokerStatus: 'smoker' | 'non-smoker';
  help: boolean;
}

function parseArgs(): QuoteArgs {
  const args = process.argv.slice(2);
  const result: QuoteArgs = {
    carriers: [],
    lifeCover: 500000,
    criticalIllness: 0,
    firstName: 'John',
    lastName: 'Smith',
    dateOfBirth: '1985-06-15',
    gender: 'male',
    smokerStatus: 'non-smoker',
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const nextArg = args[i + 1];

    switch (arg) {
      case '--help':
      case '-h':
        result.help = true;
        break;
      case '--carriers':
      case '-c':
        result.carriers = nextArg?.split(',').map(c => c.trim().toLowerCase()) || [];
        i++;
        break;
      case '--life-cover':
      case '-l':
        result.lifeCover = parseInt(nextArg, 10) || 500000;
        i++;
        break;
      case '--critical-illness':
      case '--trauma':
      case '-t':
        result.criticalIllness = parseInt(nextArg, 10) || 0;
        i++;
        break;
      case '--first-name':
        result.firstName = nextArg || 'John';
        i++;
        break;
      case '--last-name':
        result.lastName = nextArg || 'Smith';
        i++;
        break;
      case '--dob':
        result.dateOfBirth = nextArg || '1985-06-15';
        i++;
        break;
      case '--gender':
        result.gender = (nextArg === 'female' ? 'female' : 'male');
        i++;
        break;
      case '--smoker':
        result.smokerStatus = (nextArg === 'yes' ? 'smoker' : 'non-smoker');
        i++;
        break;
    }
  }

  return result;
}

function showHelp(): void {
  console.log(`
Insurance Quote CLI Runner

USAGE:
  npx tsx run-quote.ts [OPTIONS]

OPTIONS:
  -c, --carriers <list>       Comma-separated carrier names (required)
                              Available: chubb, partners, aia, asteron
  -l, --life-cover <amount>   Life cover amount in dollars (default: 500000)
  -t, --critical-illness <amount>  Critical illness/trauma cover (default: 0)
  --first-name <name>         Client first name (default: John)
  --last-name <name>          Client last name (default: Smith)
  --dob <YYYY-MM-DD>          Date of birth (default: 1985-06-15)
  --gender <male|female>      Gender (default: male)
  --smoker <yes|no>           Smoker status (default: no)
  -h, --help                  Show this help message

EXAMPLES:
  # Compare Chubb and Partners for $400k coverage
  npx tsx run-quote.ts --carriers chubb,partners --life-cover 400000

  # Single carrier with critical illness
  npx tsx run-quote.ts --carriers chubb --life-cover 250000 --critical-illness 100000

  # Custom client details
  npx tsx run-quote.ts --carriers partners --life-cover 500000 --first-name Jane --gender female
`);
}

// ============================================
// HELPER FUNCTIONS
// ============================================

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// CARRIER QUOTE FUNCTIONS
// ============================================

async function runChubbQuote(page: Page, args: QuoteArgs): Promise<{ carrier: string; premium: string | null }> {
  console.log('\n' + '='.repeat(60));
  console.log('CHUBB LIFE QUOTE');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/chubb');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Personal Information
  console.log('\n📝 Step 1: Personal Information');
  await page.fill('#firstName', args.firstName);
  await page.fill('#lastName', args.lastName);
  await page.fill('#dob', args.dateOfBirth);
  await page.click(`label[for="gender-${args.gender}"]`);
  await page.click(`label[for="${args.smokerStatus === 'smoker' ? 'smoker-yes' : 'non-smoker'}"]`);
  console.log('   ✅ Personal info completed');

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Coverage Selection (sliders - use mouse click)
  console.log('\n📝 Step 2: Coverage Selection');
  const cards = await page.locator('.rounded-lg').all();
  for (const card of cards) {
    const text = await card.textContent();
    if (text?.includes('Life Cover') && !text?.includes('Critical')) {
      const track = card.locator('span[data-orientation="horizontal"], [class*="h-2"]').first();
      const box = await track.boundingBox().catch(() => null);
      if (box) {
        const pct = (args.lifeCover - 100000) / (2000000 - 100000);
        await page.mouse.click(box.x + box.width * pct, box.y + box.height / 2);
        console.log(`   ✅ Life Cover: $${args.lifeCover.toLocaleString()}`);
        await delay(300);
      }
    } else if (text?.includes('Critical Illness') && args.criticalIllness > 0) {
      const track = card.locator('span[data-orientation="horizontal"], [class*="h-2"]').first();
      const box = await track.boundingBox().catch(() => null);
      if (box) {
        const pct = (args.criticalIllness - 25000) / (500000 - 25000);
        await page.mouse.click(box.x + box.width * pct, box.y + box.height / 2);
        console.log(`   ✅ Critical Illness: $${args.criticalIllness.toLocaleString()}`);
        await delay(300);
      }
    }
  }

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 3: Existing Cover
  console.log('\n📝 Step 3: Existing Cover');
  await page.click('label:has-text("No, I don\'t have existing cover")');
  await delay(500);

  await page.click('button:has-text("Get My Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Extract result
  const resultText = await page.locator('body').innerText();
  let premiumMatch = resultText.match(/\$[\d,]+\.?\d*\s*per month/i);
  if (!premiumMatch) {
    const amountMatch = resultText.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);
    if (amountMatch) premiumMatch = [amountMatch[1] + ' per month'];
  }

  console.log('\n💰 Quote Result:', premiumMatch?.[0] || 'N/A');
  return { carrier: 'Chubb Life', premium: premiumMatch?.[0] || null };
}

async function runPartnersQuote(page: Page, args: QuoteArgs): Promise<{ carrier: string; premium: string | null }> {
  console.log('\n' + '='.repeat(60));
  console.log('PARTNERS LIFE QUOTE');
  console.log('='.repeat(60));

  await page.goto('https://health-quote-explorer.lovable.app/partners');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  await page.click('button:has-text("Get Started")');
  await page.waitForLoadState('networkidle');
  await delay(1000);

  // Step 1: Your Details
  console.log('\n📝 Step 1: Your Details');
  await page.fill('#firstName', args.firstName);
  await page.fill('#lastName', args.lastName);
  await page.fill('#email', `${args.firstName.toLowerCase()}.${args.lastName.toLowerCase()}@example.com`);
  await page.fill('#phone', '0412345678');
  await page.fill('#dob', args.dateOfBirth);
  await page.locator(`button:has-text("${args.gender === 'male' ? 'Male' : 'Female'}")`).first().click();
  await page.locator(`button:has-text("${args.smokerStatus === 'smoker' ? 'Yes' : 'No'}")`).first().click();
  console.log('   ✅ Personal info completed');

  await page.click('button:has-text("Continue")');
  await page.waitForLoadState('networkidle');
  await delay(1500);

  // Step 2: Cover Options
  console.log('\n📝 Step 2: Cover Options');

  // Select Life Cover
  const lifeCoverCard = page.locator('text=Life Cover').first();
  if (await lifeCoverCard.count() > 0) {
    await lifeCoverCard.click();
    await delay(500);
    console.log('   ✅ Selected: Life Cover');
  }

  // Select Trauma Cover if requested
  if (args.criticalIllness > 0) {
    const traumaCoverCard = page.locator('text=Trauma Cover').first();
    if (await traumaCoverCard.count() > 0) {
      await traumaCoverCard.click();
      await delay(500);
      console.log('   ✅ Selected: Trauma Cover');
    }
  }

  await delay(1000);

  // Fill cover amounts
  const allVisibleInputs = page.locator('input:visible');
  const inputCount = await allVisibleInputs.count();

  if (inputCount >= 1) {
    const firstInput = allVisibleInputs.nth(0);
    await firstInput.click({ clickCount: 3 });
    await delay(100);
    await firstInput.fill(String(args.lifeCover));
    console.log(`   ✅ Life Cover: $${args.lifeCover.toLocaleString()}`);
  }

  if (inputCount >= 2 && args.criticalIllness > 0) {
    const secondInput = allVisibleInputs.nth(1);
    await secondInput.click({ clickCount: 3 });
    await delay(100);
    await secondInput.fill(String(args.criticalIllness));
    console.log(`   ✅ Trauma Cover: $${args.criticalIllness.toLocaleString()}`);
  }

  await page.click('button:has-text("Get Quote")');
  await page.waitForLoadState('networkidle');
  await delay(2000);

  // Extract result
  const resultText = await page.locator('body').innerText();
  let premiumMatch = resultText.match(/\$[\d,]+\.?\d*\s*per month/i);
  if (!premiumMatch) {
    const amountMatch = resultText.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);
    if (amountMatch) premiumMatch = [amountMatch[1] + ' per month'];
  }

  console.log('\n💰 Quote Result:', premiumMatch?.[0] || 'N/A');
  return { carrier: 'Partners Life', premium: premiumMatch?.[0] || null };
}

// ============================================
// MAIN EXECUTION
// ============================================

async function main(): Promise<void> {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  if (args.carriers.length === 0) {
    console.error('Error: No carriers specified. Use --carriers chubb,partners');
    console.error('Run with --help for usage information.');
    process.exit(1);
  }

  console.log('🚀 INSURANCE QUOTE AUTOMATION');
  console.log('═'.repeat(50));
  console.log(`\nClient: ${args.firstName} ${args.lastName}`);
  console.log(`DOB: ${args.dateOfBirth} | Gender: ${args.gender} | Smoker: ${args.smokerStatus}`);
  console.log(`\nRequested Coverage:`);
  console.log(`  • Life Cover: $${args.lifeCover.toLocaleString()}`);
  if (args.criticalIllness > 0) {
    console.log(`  • Critical Illness: $${args.criticalIllness.toLocaleString()}`);
  }
  console.log(`\nCarriers: ${args.carriers.join(', ')}`);

  const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const results: { carrier: string; premium: string | null }[] = [];

  try {
    for (const carrier of args.carriers) {
      switch (carrier) {
        case 'chubb':
          results.push(await runChubbQuote(page, args));
          break;
        case 'partners':
          results.push(await runPartnersQuote(page, args));
          break;
        case 'aia':
          console.log(`\n⚠️ AIA carrier not yet implemented in CLI`);
          break;
        case 'asteron':
          console.log(`\n⚠️ Asteron carrier not yet implemented in CLI`);
          break;
        default:
          console.log(`\n⚠️ Unknown carrier: ${carrier}`);
      }
    }
  } catch (error) {
    console.error('\n❌ Error:', error);
  }

  await browser.close();

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('QUOTE COMPARISON');
  console.log('═'.repeat(60));

  console.log('\n┌────────────────────┬────────────────────┐');
  console.log('│ Carrier            │ Monthly Premium    │');
  console.log('├────────────────────┼────────────────────┤');
  for (const r of results) {
    const premium = r.premium || 'N/A';
    console.log(`│ ${r.carrier.padEnd(18)} │ ${premium.substring(0, 18).padEnd(18)} │`);
  }
  console.log('└────────────────────┴────────────────────┘');

  // Find cheapest
  const validResults = results.filter(r => r.premium);
  if (validResults.length >= 2) {
    const parsed = validResults.map(r => ({
      carrier: r.carrier,
      amount: parseFloat(r.premium!.replace(/[^\d.]/g, ''))
    }));
    parsed.sort((a, b) => a.amount - b.amount);
    const diff = parsed[parsed.length - 1].amount - parsed[0].amount;
    console.log(`\n💡 ${parsed[0].carrier} is $${diff.toFixed(2)} cheaper per month`);
  }
}

main().catch(console.error);
