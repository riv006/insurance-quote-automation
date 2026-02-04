import { chromium, Page } from 'playwright';

async function captureAllElements(page: Page, carrierName: string) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Deep capture for: ${carrierName}`);
  console.log('='.repeat(60));
  console.log('URL:', page.url());

  // Scroll to bottom to load all content
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  // Get page text content
  const pageText = await page.evaluate(() => document.body.innerText);
  console.log('\n--- Page Content ---');
  console.log(pageText.substring(0, 2000));

  // Take screenshot
  await page.screenshot({
    path: `screenshots/${carrierName.toLowerCase().replace(/\s+/g, '-')}-deep.png`,
    fullPage: true
  });

  // Get ALL interactive elements
  const elements = await page.evaluate(() => {
    const result: any[] = [];
    const seen = new Set<string>();

    document.querySelectorAll('input, select, textarea, button, [role="slider"], [type="range"]').forEach((el: any) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 5 || rect.height < 5) return;

      // Find label
      let label = '';
      if (el.id) {
        const lbl = document.querySelector(`label[for="${el.id}"]`);
        if (lbl) label = lbl.textContent?.trim() || '';
      }
      if (!label) {
        const parent = el.closest('div, label, fieldset');
        if (parent) {
          const lbl = parent.querySelector('label, .label, [class*="label"]');
          if (lbl && !lbl.contains(el)) label = lbl.textContent?.trim() || '';
        }
      }
      if (!label) label = el.placeholder || el.getAttribute('aria-label') || '';

      // Get options for select
      let options: any[] = [];
      if (el.tagName === 'SELECT') {
        options = Array.from(el.options).map((o: any) => ({ value: o.value, text: o.text }));
      }

      // Build selector
      let selector = '';
      if (el.id) selector = `#${el.id}`;
      else if (el.name) selector = `[name="${el.name}"]`;

      const key = `${el.tagName}-${el.id || el.name || label}`;
      if (seen.has(key)) return;
      seen.add(key);

      result.push({
        tag: el.tagName,
        type: el.type || el.getAttribute('role') || '',
        id: el.id || '',
        name: el.name || '',
        label,
        placeholder: el.placeholder || '',
        selector,
        options: options.length > 0 ? options : undefined,
        buttonText: el.tagName === 'BUTTON' ? el.textContent?.trim().substring(0, 50) : undefined,
        min: el.min || el.getAttribute('aria-valuemin') || '',
        max: el.max || el.getAttribute('aria-valuemax') || '',
      });
    });

    return result;
  });

  console.log('\n--- Interactive Elements ---');
  elements.forEach((el, i) => {
    console.log(`\n${i + 1}. [${el.tag}] type="${el.type}"`);
    console.log(`   id="${el.id}" name="${el.name}"`);
    console.log(`   Selector: ${el.selector || 'N/A'}`);
    console.log(`   Label: "${el.label}"`);
    if (el.placeholder) console.log(`   Placeholder: "${el.placeholder}"`);
    if (el.options) console.log(`   Options: ${JSON.stringify(el.options)}`);
    if (el.buttonText) console.log(`   Button: "${el.buttonText}"`);
    if (el.min || el.max) console.log(`   Range: ${el.min} - ${el.max}`);
  });

  return elements;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // ===== CHUBB LIFE =====
  console.log('\n\n========== CHUBB LIFE ==========');
  await page.goto('https://health-quote-explorer.lovable.app/chubb');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await captureAllElements(page, 'Chubb Life');

  // ===== PARTNERS LIFE =====
  console.log('\n\n========== PARTNERS LIFE ==========');
  await page.goto('https://health-quote-explorer.lovable.app/partners');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Click "Get Started" if present
  const getStarted = page.locator('button:has-text("Get Started")');
  if (await getStarted.count() > 0) {
    console.log('Clicking "Get Started"...');
    await getStarted.click();
    await page.waitForTimeout(1000);
  }

  await captureAllElements(page, 'Partners Life');

  await browser.close();
  console.log('\n\nDone!');
}

main().catch(console.error);
