import { chromium } from 'playwright';

async function explorePortal() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();

  console.log('Navigating to portal...');
  await page.goto('https://health-quote-explorer.lovable.app/');
  await page.waitForLoadState('networkidle');

  // Wait a bit for any dynamic content
  await page.waitForTimeout(3000);

  // Take a screenshot
  await page.screenshot({ path: 'screenshots/portal-explore.png', fullPage: true });
  console.log('Screenshot saved to screenshots/portal-explore.png');

  // Get page title
  const title = await page.title();
  console.log('Page title:', title);

  // Get all form elements
  const formElements = await page.evaluate(() => {
    const elements: any[] = [];

    // Get all inputs
    document.querySelectorAll('input, select, textarea, button').forEach((el: any) => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const label = el.labels?.[0]?.textContent ||
                      el.placeholder ||
                      el.getAttribute('aria-label') ||
                      el.name ||
                      el.id;

        let options: string[] = [];
        if (el.tagName === 'SELECT') {
          options = Array.from(el.options).map((o: any) => `${o.value}: ${o.text}`);
        }

        elements.push({
          tag: el.tagName,
          type: el.type,
          name: el.name,
          id: el.id,
          placeholder: el.placeholder,
          label: label?.trim(),
          className: el.className,
          options: options.length > 0 ? options : undefined,
        });
      }
    });

    return elements;
  });

  console.log('\n=== Form Elements Found ===');
  formElements.forEach((el, i) => {
    console.log(`\n${i + 1}. ${el.tag} (${el.type || 'N/A'})`);
    console.log(`   Name: ${el.name || 'N/A'}`);
    console.log(`   ID: ${el.id || 'N/A'}`);
    console.log(`   Label: ${el.label || 'N/A'}`);
    if (el.options) {
      console.log(`   Options: ${el.options.join(', ')}`);
    }
  });

  // Get all text content to understand the page
  const headings = await page.evaluate(() => {
    const h: string[] = [];
    document.querySelectorAll('h1, h2, h3, h4, label, [class*="title"], [class*="header"]').forEach((el) => {
      const text = el.textContent?.trim();
      if (text && text.length < 100) {
        h.push(`${el.tagName}: ${text}`);
      }
    });
    return h;
  });

  console.log('\n=== Page Headings/Labels ===');
  headings.forEach(h => console.log(h));

  // Look for carrier/insurer references
  const pageText = await page.evaluate(() => document.body.innerText);
  console.log('\n=== Full Page Text ===');
  console.log(pageText.substring(0, 3000));

  await browser.close();
  console.log('\nExploration complete.');
}

explorePortal().catch(console.error);
