# Invocation Examples

## CLI Usage

### Basic Quote Comparison
```bash
# Compare Chubb and Partners Life for $400k coverage
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb,partners \
  --life-cover 400000
```

### With Critical Illness
```bash
# $400k Life + $150k Critical Illness
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb,partners \
  --life-cover 400000 \
  --critical-illness 150000
```

### Single Carrier
```bash
# Just Chubb
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb \
  --life-cover 250000
```

### Custom Client Details
```bash
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers partners \
  --life-cover 500000 \
  --first-name Jane \
  --last-name Doe \
  --gender female \
  --dob 1990-03-20
```

### Show Help
```bash
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts --help
```

---

## Slash Command Usage

### Basic
```
/quote chubb,partners 400000
```

### With Critical Illness
```
/quote chubb,partners 400000 150000
```

### Single Carrier
```
/quote chubb 250000
```

---

## Natural Language Triggers

The skill should be invoked when users say:
- "Get me quotes from Chubb and Partners for $400k life cover"
- "Compare insurance quotes for $500k coverage"
- "Run quote automation for Partners Life"
- "I need a quote comparison for $400k life and $150k critical illness"

---

## Expected Output

```
🚀 INSURANCE QUOTE AUTOMATION
══════════════════════════════════════════════════

Client: John Smith
DOB: 1985-06-15 | Gender: male | Smoker: non-smoker

Requested Coverage:
  • Life Cover: $400,000
  • Critical Illness: $150,000

Carriers: chubb, partners

============================================================
CHUBB LIFE QUOTE
============================================================

📝 Step 1: Personal Information
   ✅ Personal info completed

📝 Step 2: Coverage Selection
   ✅ Life Cover: $400,000
   ✅ Critical Illness: $150,000

📝 Step 3: Existing Cover
   ✅ No existing cover

💰 Quote Result: $843.69 per month

============================================================
PARTNERS LIFE QUOTE
============================================================

📝 Step 1: Your Details
   ✅ Personal info completed

📝 Step 2: Cover Options
   ✅ Selected: Life Cover
   ✅ Selected: Trauma Cover
   ✅ Life Cover: $400,000
   ✅ Trauma Cover: $150,000

💰 Quote Result: $863.77 per month

════════════════════════════════════════════════════════════
QUOTE COMPARISON
════════════════════════════════════════════════════════════

┌────────────────────┬────────────────────┐
│ Carrier            │ Monthly Premium    │
├────────────────────┼────────────────────┤
│ Chubb Life         │ $843.69 per month  │
│ Partners Life      │ $863.77 per month  │
└────────────────────┴────────────────────┘

💡 Chubb Life is $20.08 cheaper per month
```
