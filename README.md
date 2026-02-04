# Insurance Quote Automation

Automated insurance quote extraction and comparison system using Playwright browser automation.

## Features

- **Multi-Carrier Support**: Automate quotes from Chubb Life, Partners Life, AIA, Asteron Life
- **Parallel Processing**: Run quotes against multiple carriers simultaneously
- **Self-Correcting**: Screenshot-based feedback loop for debugging and validation
- **React/Modern UI Compatible**: Handles Radix UI sliders, controlled inputs, hidden form elements
- **Sub-Agent Invocable**: CLI and slash command interfaces for programmatic invocation

## Quick Start

```bash
# Install dependencies
npm install

# Run quote comparison (Partners Life vs Chubb, $400k coverage)
npx tsx scripts/run-partners-chubb-400k.ts

# Run with custom parameters
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb,partners \
  --life-cover 400000 \
  --critical-illness 150000
```

## Project Structure

```
├── src/                    # Core automation modules
│   ├── browser/            # Playwright browser management
│   ├── carriers/           # Carrier-specific automation
│   ├── orchestrator/       # Parallel quote coordination
│   └── api/                # REST API server
├── scripts/                # Standalone quote scripts
├── configs/                # Carrier configuration files
├── screenshots/            # Generated screenshots (gitignored)
└── .claude/skills/         # Claude Code skill definition
    └── insurance-quote-automation/
        ├── SKILL.md        # Skill documentation
        ├── scripts/        # Skill-specific scripts
        ├── examples/       # Example configs
        └── templates/      # Reusable templates
```

## Usage

### CLI Interface

```bash
# Compare two carriers
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb,partners \
  --life-cover 400000

# Single carrier with critical illness
npx tsx .claude/skills/insurance-quote-automation/scripts/run-quote.ts \
  --carriers chubb \
  --life-cover 250000 \
  --critical-illness 100000
```

### API Server

```bash
# Start the API server
npm run dev

# Request quotes via API
curl -X POST http://localhost:3000/quotes \
  -H "Content-Type: application/json" \
  -d '{"carriers": ["chubb", "partners"], "client": {...}, "coverage": {...}}'
```

## Adding New Carriers

1. Perform portal reconnaissance using `scripts/explore-portal.ts`
2. Create carrier config in `configs/{carrier}.json`
3. Use template from `.claude/skills/insurance-quote-automation/templates/`
4. Test and iterate using screenshot feedback

See `.claude/skills/insurance-quote-automation/SKILL.md` for detailed methodology.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `HEADLESS` | `true` | Run browser headless |
| `SCREENSHOT_DIR` | `./screenshots` | Screenshot storage path |
| `NAVIGATION_TIMEOUT` | `30000` | Element wait timeout (ms) |
| `CARRIER_TIMEOUT` | `120000` | Per-carrier timeout (ms) |

## Testing

```bash
# Run unit tests
npm test

# Run E2E tests
npm run test:e2e
```

## License

MIT
