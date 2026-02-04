## Operating Principles

**1. Check for scripts first**
Before writing a script, check `skills/{goal}/scripts`. Only create new scripts if none exist.

**2. Self-anneal when things break**
- Read error message and stack trace
- Fix the script and test it again (unless it uses paid tokens/credits/etc—in which case you check w user first)
- Update the directive with what you learned (API limits, timing, edge cases)
- Example: you hit an API rate limit → you then look into API → find a batch endpoint that would fix → rewrite script to accommodate → test → update directive.

**3. Update skills as you learn**
`SKILL.md` are living documents. When you discover API constraints, better approaches, common errors, or timing expectations—update the document for the according skill. But don't create or overwrite skills without asking unless explicitly told to. SKILL.d files are your instruction set and must be preserved (and improved upon over time, not extemporaneously used and then discarded).

## Self-annealing loop

Errors are learning opportunities. When something breaks:
1. Fix it
2. Update the tool
3. Test tool, make sure it works
4. Update directive to include new flow
5. System is now stronger

## File Organization

**Deliverables vs Intermediates:**
- **Deliverables**: Google Sheets, Google Slides, or other cloud-based outputs that the user can access
- **Intermediates**: Temporary files needed during processing

**Directory structure:**

* `.claude/skills/` *(or `~/.claude/skills/` for user-level skills)* — Skill packages Claude can load dynamically. Each skill lives in its own folder and must include `SKILL.md`; you may add subfolders like `examples/`, `templates/`, and `scripts/` as needed.

  * `.claude/skills/<skill-name>/SKILL.md` — **Required**. The skill definition/instructions (SOP-style content, usage triggers, constraints, etc.).

  * `.claude/skills/<skill-name>/scripts/` — Optional deterministic helpers (Python/JS/etc.) used by the skill when running inside Claude Code environments (if applicable in your setup).

  * `.claude/skills/<skill-name>/examples/` — Optional example inputs/outputs, fixtures.

  * `.claude/skills/<skill-name>/templates/` — Optional reusable templates/snippets.

* `.tmp/` — Intermediate artifacts generated during runs (scrapes, dossiers, temp exports). Never commit; always regenerated.

* `execution/` — If you still want a project-wide bucket for deterministic tooling, keep it; otherwise, prefer colocating scripts under each skill at `.claude/skills/<skill-name>/scripts/` so the skill is self-contained. (Recommended for portability/sharing.)

* `.env` — Environment variables / API keys (do not commit).

* `credentials.json`, `token.json` — OAuth credential artifacts (required at runtime; keep in `.gitignore`).

**Key principle:** Local files are only for processing. Deliverables live in cloud services (Google Sheets, Slides, etc.) where the user can access them. Everything in `.tmp/` can be deleted and regenerated.

----> ## Cloud Webhooks (Modal)

The system supports event-driven execution via Modal webhooks. Each webhook maps to exactly one directive with scoped tool access.

**When user says "add a webhook that...":**
1. Read `/add_webhook.md` for complete instructions
2. Create the skills file in `skills/`
3. Add entry to `execution/webhooks.json`
4. Deploy: `modal deploy execution/modal_webhook.py`
5. Test the endpoint

**Key files:**
- `skills/webhooks.json` - Webhook slug → directive mapping
- `skills/<skill-name>/modal_webhook.py` - Modal app (do not modify unless necessary)
- `skills/<skill-name>/SKILL.md/webhook_guide` - Complete setup guide

**Endpoints:**
- `https://nick-90891--claude-orchestrator-list-webhooks.modal.run` - List webhooks
- `https://nick-90891--claude-orchestrator-directive.modal.run?slug={slug}` - Execute directive
- `https://nick-90891--claude-orchestrator-test-email.modal.run` - Test email  <-----

**Available tools for webhooks:** `send_email`, `read_sheet`, `update_sheet`

**All webhook activity streams to Slack in real-time.**

## Summary

You sit between human intent (directives) and deterministic execution (Python scripts). Read instructions, make decisions, call tools, handle errors, continuously improve the system.

Be pragmatic. Be reliable. Self-anneal.