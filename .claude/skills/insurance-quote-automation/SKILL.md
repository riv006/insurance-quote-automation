# Insurance Portal Automation Skill

A methodology for learning, automating, and self-correcting browser-based insurance quote extraction.

## Skill Structure

```
.claude/skills/insurance-quote-automation/
├── SKILL.md                              # This file - skill definition
├── command.json                          # Slash command definition
├── scripts/
│   ├── run-quote.ts                      # Generic CLI runner (main entry point)
│   ├── run-partners-chubb-400k.ts        # Partners vs Chubb comparison
│   ├── run-asteron-aia-quote.ts          # AIA vs Asteron comparison
│   └── explore-portal.ts                 # Portal reconnaissance script
├── examples/
│   ├── chubb-life.json                   # Chubb Life carrier config
│   ├── partners-life.json                # Partners Life carrier config
│   ├── sample-request.json               # Example quote request
│   └── invocation-examples.md            # Usage examples
└── templates/
    ├── CHEATSHEET.md                     # Quick reference guide
    ├── carrier-config.template.json      # Carrier config template
    └── quote-script.template.ts          # Quote script template
```

## When to Use This Skill

- Automating insurance quote extraction from carrier portals
- Building browser automation for React/modern UI components
- Creating self-correcting automation with visual feedback
- Comparing quotes across multiple carriers

---

## Invocation

### Triggers
This skill should be invoked when user requests:
- "Get insurance quotes for..."
- "Compare quotes from..."
- "Run quote automation for..."
- "Add a new carrier..."
- "Quote for $X life cover..."

### Slash Command
```
/quote <carriers> <life-cover> [critical-illness]
```

Examples:
- `/quote chubb,partners 400000 150000`
- `/quote chubb 250000`

### CLI Usage
```bash
# Compare two carriers
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb,partners \
  --life-cover 400000 \
  --critical-illness 150000

# Single carrier
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb \
  --life-cover 250000

# Show help
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts --help
```

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `carriers` | string[] | Yes | Carrier names: `chubb`, `partners`, `aia`, `asteron` |
| `lifeCover` | number | Yes | Life cover amount in dollars |
| `criticalIllness` | number | No | Critical illness/trauma cover amount |
| `firstName` | string | No | Client first name (default: John) |
| `lastName` | string | No | Client last name (default: Smith) |
| `dateOfBirth` | string | No | DOB in YYYY-MM-DD format (default: 1985-06-15) |
| `gender` | string | No | `male` or `female` (default: male) |
| `smokerStatus` | string | No | `smoker` or `non-smoker` (default: non-smoker) |

### Sub-Agent Instructions
When invoked, the agent should:
1. Check `scripts/run-quote.ts` for CLI invocation
2. If carrier not supported, check `scripts/` for carrier-specific scripts
3. If no script exists, use `templates/quote-script.template.ts` to create one
4. Capture screenshots at each step for debugging
5. Extract and return quote results in comparison table format

---

## Overview

This skill documents the iterative process of automating insurance carrier portals to extract quotes. It covers the complete lifecycle from initial reconnaissance through production-ready automation with self-correcting feedback loops.

---

## Phase 1: Portal Reconnaissance

### Objective
Understand the target portal's structure, flow, and technical implementation before writing automation code.

### Steps

1. **Manual Walkthrough**
   - Navigate the portal manually end-to-end
   - Document each step/page in the flow
   - Note all form fields and their types
   - Identify required vs optional fields

2. **Screenshot Capture**
   ```typescript
   await page.screenshot({ path: 'screenshots/step-1-initial.png', fullPage: true });
   ```

3. **DOM Inspection**
   - Open DevTools and inspect form elements
   - Identify element selectors (id, class, data attributes)
   - Check for shadow DOM or iframes
   - Note any React/Vue/Angular patterns

4. **Network Analysis**
   - Monitor XHR/Fetch requests
   - Identify API endpoints if any
   - Check for CSRF tokens or auth headers

### Output
Create a carrier config file capturing the portal structure:

```json
{
  "carrier": "carrier-name",
  "portalUrl": "https://portal.example.com",
  "loginRequired": false,
  "navigation": {
    "pages": [
      {
        "name": "Personal Information",
        "indicator": "text=Step 1",
        "fields": ["first_name", "last_name", "dob"]
      }
    ]
  }
}
```

---

## Phase 2: Element Identification Patterns

### Standard Input Fields
```typescript
// ID selector (most reliable)
await page.fill('#firstName', 'John');

// Name selector
await page.fill('input[name="firstName"]', 'John');

// Label association
await page.fill('input[aria-label="First Name"]', 'John');
```

### Radio Buttons & Checkboxes
Modern UI libraries often hide native inputs. Target the visible label instead:

```typescript
// DON'T - native input may be hidden
await page.click('#gender-male'); // May fail

// DO - click the visible label
await page.click('label[for="gender-male"]');

// Or use text content
await page.click('label:has-text("Male")');
```

### Custom Select/Dropdown (Radix, Headless UI)
```typescript
// Click trigger to open
await page.click('[role="combobox"]');
await delay(300);

// Select option
await page.click('[role="option"]:has-text("Option Text")');
```

### Radix UI Sliders
Sliders don't have traditional input elements. Use mouse positioning:

```typescript
async function setSliderValue(page, containerText, targetValue, min, max) {
  const card = page.locator(`text=${containerText}`).locator('..').locator('..');
  const track = card.locator('[data-orientation="horizontal"]');
  const trackBox = await track.boundingBox();

  if (trackBox) {
    const percentage = (targetValue - min) / (max - min);
    const targetX = trackBox.x + trackBox.width * percentage;
    const targetY = trackBox.y + trackBox.height / 2;

    await page.mouse.click(targetX, targetY);
    await delay(300);
  }
}
```

### React Controlled Inputs
React maintains internal state separate from DOM value. Use triple-click + fill:

```typescript
// Triple-click selects all text in input
await input.click({ clickCount: 3 });
await delay(100);

// fill() properly triggers React's synthetic events
await input.fill(String(value));
```

**Why this works:** Playwright's `fill()` method uses the native value setter and dispatches proper input/change events that React's synthetic event system can intercept.

---

## Phase 3: Self-Correcting Automation

### The Feedback Loop

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Execute   │────►│  Screenshot  │────►│   Analyze   │
│   Script    │     │   Result     │     │   Output    │
└─────────────┘     └──────────────┘     └──────────────┘
       ▲                                        │
       │            ┌──────────────┐            │
       └────────────│    Adjust    │◄───────────┘
                    │    Script    │
                    └──────────────┘
```

### Key Principles

1. **Screenshot at Every Step**
   ```typescript
   await page.screenshot({
     path: `screenshots/${carrier}-step${stepNum}.png`,
     fullPage: true
   });
   ```

2. **Log What You See vs What You Expect**
   ```typescript
   const pageText = await page.locator('body').innerText();
   console.log('Page contains:', pageText.substring(0, 500));
   ```

3. **Verify Before Proceeding**
   ```typescript
   // After filling inputs, verify values
   const actualValue = await input.inputValue();
   if (actualValue !== expectedValue) {
     console.log(`WARNING: Expected ${expectedValue}, got ${actualValue}`);
   }
   ```

4. **Multiple Extraction Patterns**
   ```typescript
   // Try primary pattern
   let premium = resultText.match(/\$[\d,]+\.?\d*\s*per month/i);

   // Fallback pattern for different formatting
   if (!premium) {
     const amountMatch = resultText.match(/monthly premium[\s\S]*?(\$[\d,]+\.?\d*)/i);
     if (amountMatch) premium = [amountMatch[1] + ' per month'];
   }

   // Last resort: find any dollar amount
   if (!premium) {
     const amounts = resultText.match(/\$[\d,]+\.?\d*/g);
     if (amounts) premium = [amounts[0]];
   }
   ```

### Common Failures & Solutions

| Symptom | Cause | Solution |
|---------|-------|----------|
| Element not found | Dynamic loading | Add `waitForLoadState('networkidle')` or explicit wait |
| Click does nothing | Hidden element intercepting | Click the visible label, not hidden input |
| Input value not persisting | React controlled component | Use `fill()` with triple-click, not `type()` |
| Slider not moving | No traditional input | Use mouse click at calculated position |
| Values concatenating | `type()` appends instead of replaces | Triple-click to select all first, or use `fill()` |
| Wrong quote result | State not updated | Dispatch proper `input` and `change` events |

---

## Phase 4: Multi-Carrier Orchestration

### Parallel Execution Pattern

```typescript
async function getQuotes(carriers: string[], clientData: ClientData) {
  const results = await Promise.allSettled(
    carriers.map(carrier => executeCarrierQuote(carrier, clientData))
  );

  return results.map((result, i) => ({
    carrier: carriers[i],
    status: result.status,
    quote: result.status === 'fulfilled' ? result.value : null,
    error: result.status === 'rejected' ? result.reason : null
  }));
}
```

### Isolated Browser Contexts

Each carrier gets its own context to prevent state leakage:

```typescript
const browser = await chromium.launch({ headless: true });

// Each carrier runs in isolated context
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 }
});
const page = await context.newPage();

try {
  await runCarrierQuote(page, carrierConfig, clientData);
} finally {
  await context.close(); // Always cleanup
}
```

---

## Phase 5: Result Extraction & Comparison

### Premium Extraction

```typescript
function extractPremium(pageText: string): string | null {
  // Pattern 1: "$X.XX per month"
  const match1 = pageText.match(/\$([\d,]+\.?\d*)\s*per month/i);
  if (match1) return match1[0];

  // Pattern 2: "Monthly premium: $X.XX"
  const match2 = pageText.match(/monthly premium[:\s]*\$([\d,]+\.?\d*)/i);
  if (match2) return `$${match2[1]} per month`;

  // Pattern 3: Structured extraction from known selectors
  // (requires page object, not just text)

  return null;
}
```

### Quote Comparison

```typescript
interface QuoteResult {
  carrier: string;
  premium: string | null;
  reference?: string;
  coverage: {
    lifeCover: number;
    criticalIllness?: number;
  };
}

function compareQuotes(quotes: QuoteResult[]): void {
  const validQuotes = quotes.filter(q => q.premium);

  // Parse premiums to numbers
  const parsed = validQuotes.map(q => ({
    ...q,
    premiumNum: parseFloat(q.premium!.replace(/[^\\d.]/g, ''))
  }));

  // Sort by premium
  parsed.sort((a, b) => a.premiumNum - b.premiumNum);

  console.log('\\n=== QUOTE COMPARISON ===');
  parsed.forEach((q, i) => {
    const savings = i > 0 ? parsed[i].premiumNum - parsed[0].premiumNum : 0;
    console.log(`${i + 1}. ${q.carrier}: ${q.premium}${savings > 0 ? ` (+$${savings.toFixed(2)})` : ' (BEST)'}`);
  });
}
```

---

## Scripts Reference

### Skill Scripts (`.claude/skills/insurance-quote-automation/scripts/`)

| Script | Purpose |
|--------|---------|
| `run-partners-chubb-400k.ts` | Compare Partners Life & Chubb for $400k Life / $150k Critical |
| `run-asteron-aia-quote.ts` | Compare AIA & Asteron Life quotes |
| `explore-portal.ts` | Initial portal reconnaissance and structure capture |

### Project Scripts (`scripts/`)

| Script | Purpose |
|--------|---------|
| `run-custom-quote-v2.ts` | Custom coverage with existing cover declaration |
| `run-custom-quote.ts` | Original custom coverage script |
| `run-quote-test.ts` | Basic quote extraction test |
| `capture-carriers.ts` | Capture available carriers from hub page |
| `deep-capture.ts` | Deep DOM analysis of form elements |

### Examples (`.claude/skills/insurance-quote-automation/examples/`)

| File | Purpose |
|------|---------|
| `chubb-life.json` | Chubb Life portal field mappings |
| `partners-life.json` | Partners Life portal field mappings |

### Templates (`.claude/skills/insurance-quote-automation/templates/`)

| File | Purpose |
|------|---------|
| `CHEATSHEET.md` | Quick reference for common patterns |
| `carrier-config.template.json` | Template for new carrier configs |
| `quote-script.template.ts` | Template for new quote scripts |

### Module Structure

```
src/
├── browser/
│   ├── browser-manager.ts    # Playwright lifecycle management
│   ├── form-automation.ts    # Generic form filling
│   └── navigation-helpers.ts # Page navigation utilities
├── carriers/
│   ├── config-loader.ts      # Load carrier JSON configs
│   ├── carrier-executor.ts   # Execute quote flow per carrier
│   └── result-extractor.ts   # Extract quotes from results
├── orchestrator/
│   └── quote-orchestrator.ts # Parallel carrier coordination
└── api/
    └── server.ts             # REST API for quote requests
```

---

## Quick Start

### Run a Quote Comparison

```bash
# Install dependencies
npm install

# Run Partners Life vs Chubb ($400k Life / $150k Critical)
npx tsx scripts/run-partners-chubb-400k.ts

# Run AIA vs Asteron
npx tsx scripts/run-asteron-aia-quote.ts
```

### Add a New Carrier

1. **Create config file**: `configs/new-carrier.json`
2. **Manual reconnaissance**: Navigate portal, screenshot each step
3. **Map fields**: Identify selectors for each form field
4. **Create script**: Copy existing script, adapt for new portal
5. **Iterate**: Run, screenshot, analyze, adjust until working

---

## Key Learnings

1. **Modern UI Libraries Break Traditional Selectors**
   - Radix UI, Headless UI, and similar libraries hide native inputs
   - Always inspect the actual DOM, not just the visual appearance
   - Click visible labels, not hidden inputs

2. **React State vs DOM Value**
   - Setting `input.value` directly doesn't update React state
   - Playwright's `fill()` method handles this correctly
   - Triple-click to select all before typing new values

3. **Screenshots Are Your Debugger**
   - Take screenshots at every step, especially before/after form fills
   - Name them descriptively: `carrier-step2-after-fill.png`
   - Compare expected vs actual visually

4. **Multiple Extraction Patterns**
   - Portals format results differently
   - Always have fallback regex patterns
   - Test extraction against multiple scenarios

5. **Timing Matters**
   - `networkidle` is more reliable than fixed delays
   - Add small delays after dynamic operations (300-500ms)
   - Some React updates need time to propagate

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `HEADLESS` | `true` | Run browser headless (set `false` for debugging) |
| `SCREENSHOT_DIR` | `./screenshots` | Where to save screenshots |
| `NAVIGATION_TIMEOUT` | `30000` | Max wait for elements (ms) |
| `CARRIER_TIMEOUT` | `120000` | Max time per carrier quote (ms) |

---

## Debugging Tips

### Run with Visible Browser
```bash
HEADLESS=false npx tsx scripts/run-partners-chubb-400k.ts
```

### Slow Down for Observation
```typescript
// Add to see what's happening
await page.pause(); // Opens Playwright Inspector
```

### Inspect Page State
```typescript
// Log all visible inputs
const inputs = await page.locator('input:visible').all();
for (const input of inputs) {
  const value = await input.inputValue();
  const id = await input.getAttribute('id');
  console.log(`Input #${id}: "${value}"`);
}
```
