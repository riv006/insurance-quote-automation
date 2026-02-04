import { chromium, Page } from 'playwright';

async function captureFormElements(page: Page, carrierName: string) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Capturing form for: ${carrierName}`);
  console.log('='.repeat(60));

  // Take screenshot
  await page.screenshot({
    path: `screenshots/${carrierName.toLowerCase().replace(/\s+/g, '-')}-form.png`,
    fullPage: true
  });

  // Get current URL
  console.log('URL:', page.url());

  // Get all form elements
  const formElements = await page.evaluate(() => {
    const elements: any[] = [];

    document.querySelectorAll('input, select, textarea, button').forEach((el: any) => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        // Try to find associated label
        let labelText = '';
        if (el.id) {
          const label = document.querySelector(`label[for="${el.id}"]`);
          if (label) labelText = label.textContent?.trim() || '';
        }
        if (!labelText) {
          const parentLabel = el.closest('label');
          if (parentLabel) {
            // Get just the label text, not nested input text
            const clone = parentLabel.cloneNode(true) as HTMLElement;
            clone.querySelectorAll('input, select, textarea').forEach(n => n.remove());
            labelText = clone.textContent?.trim() || '';
          }
        }
        if (!labelText && el.placeholder) {
          labelText = el.placeholder;
        }

        let options: { value: string; text: string }[] = [];
        if (el.tagName === 'SELECT') {
          options = Array.from(el.options).map((o: any) => ({
            value: o.value,
            text: o.text.trim()
          }));
        }

        // Generate CSS selector
        let selector = '';
        if (el.id) {
          selector = `#${el.id}`;
        } else if (el.name) {
          selector = `${el.tagName.toLowerCase()}[name="${el.name}"]`;
        }

        elements.push({
          tag: el.tagName,
          type: el.type || '',
          name: el.name || '',
          id: el.id || '',
          placeholder: el.placeholder || '',
          label: labelText,
          selector,
          options: options.length > 0 ? options : undefined,
          buttonText: el.tagName === 'BUTTON' ? el.textContent?.trim() : undefined,
        });
      }
    });

    return elements;
  });

  console.log('\n--- Form Elements ---');
  formElements.forEach((el, i) => {
    if (el.tag === 'BUTTON' && !el.buttonText?.includes('Submit') && !el.buttonText?.includes('Calculate') && !el.buttonText?.includes('Get') && !el.buttonText?.includes('Next')) {
      return; // Skip non-important buttons
    }
    console.log(`\n${i + 1}. [${el.tag}] type="${el.type}" name="${el.name}" id="${el.id}"`);
    console.log(`   Selector: ${el.selector || 'N/A'}`);
    console.log(`   Label: "${el.label}"`);
    if (el.placeholder) console.log(`   Placeholder: "${el.placeholder}"`);
    if (el.options) {
      console.log(`   Options: ${JSON.stringify(el.options)}`);
    }
    if (el.buttonText) {
      console.log(`   Button Text: "${el.buttonText}"`);
    }
  });

  return formElements;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();

  // ===== CHUBB LIFE =====
  console.log('\n\nNavigating to Chubb Life...');
  await page.goto('https://health-quote-explorer.lovable.app/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Find and click Chubb Life Start Quote link
  const chubbLink = page.locator('a:has-text("Start Quote")').nth(3); // Chubb is 4th (0-indexed: 3)
  await chubbLink.click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  await captureFormElements(page, 'Chubb Life');

  // ===== PARTNERS LIFE =====
  console.log('\n\nNavigating to Partners Life...');
  await page.goto('https://health-quote-explorer.lovable.app/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Find and click Partners Life Start Quote link
  const partnersLink = page.locator('a:has-text("Start Quote")').nth(4); // Partners is 5th (0-indexed: 4)
  await partnersLink.click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  await captureFormElements(page, 'Partners Life');

  await browser.close();
  console.log('\n\nCapture complete!');
}

main().catch(console.error);
