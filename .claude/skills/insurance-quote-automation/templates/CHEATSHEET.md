# Insurance Automation Cheat Sheet

Quick reference for common automation patterns.

---

## Element Selectors

### Basic Inputs
```typescript
await page.fill('#firstName', 'John');           // By ID
await page.fill('input[name="email"]', value);   // By name
await page.fill('[data-testid="phone"]', value); // By test ID
```

### Hidden Radio/Checkbox (Click Label)
```typescript
// WRONG - input may be hidden
await page.click('#gender-male');

// RIGHT - click visible label
await page.click('label[for="gender-male"]');
await page.click('label:has-text("Male")');
```

### Button Selection
```typescript
await page.click('button:has-text("Continue")');
await page.click('button:has-text("Get Quote")');
await page.locator('button:has-text("Male")').first().click();
```

---

## React Controlled Inputs

```typescript
// Triple-click to select all + fill
await input.click({ clickCount: 3 });
await delay(100);
await input.fill(String(value));
```

---

## Radix UI Sliders

```typescript
// Calculate click position on track
const track = card.locator('[data-orientation="horizontal"]');
const box = await track.boundingBox();
const percentage = (targetValue - min) / (max - min);
await page.mouse.click(
  box.x + box.width * percentage,
  box.y + box.height / 2
);
```

---

## Waiting Patterns

```typescript
// Wait for network to settle
await page.waitForLoadState('networkidle');

// Wait for specific element
await page.waitForSelector('.result-panel');

// Simple delay (use sparingly)
await delay(500);
```

---

## Screenshot Debugging

```typescript
// Full page screenshot
await page.screenshot({
  path: `screenshots/${carrier}-step${n}.png`,
  fullPage: true
});

// Element screenshot
await page.locator('.result').screenshot({
  path: 'screenshots/result-only.png'
});
```

---

## Premium Extraction

```typescript
const text = await page.locator('body').innerText();

// Pattern 1: "$X per month"
const match1 = text.match(/\$[\d,]+\.?\d*\s*per month/i);

// Pattern 2: "monthly premium" followed by amount
const match2 = text.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);

// Pattern 3: Any dollar amount (fallback)
const amounts = text.match(/\$[\d,]+\.?\d*/g);
```

---

## Quick Commands

```bash
# Run with visible browser
HEADLESS=false npx tsx scripts/run-partners-chubb-400k.ts

# Run specific comparison
npx tsx scripts/run-partners-chubb-400k.ts
npx tsx scripts/run-asteron-aia-quote.ts

# Start API server
npm run dev
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Element not found | Add `waitForLoadState('networkidle')` |
| Click not working | Use `label[for="id"]` instead of `#id` |
| Input not saving | Use `fill()` not `type()`, triple-click first |
| Values concatenating | Triple-click to select before typing |
| Slider not moving | Use mouse click at calculated position |
| React state mismatch | Use Playwright's `fill()` method |
