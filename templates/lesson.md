## <YYYY-MM-DD> — <one-line lesson title>

- **Change / incident:** `changes/<id>/` (tracker: <id>)
- **What happened:** two or three factual sentences, with evidence links.
- **Why it happened:** root cause, not the trigger.
- **What we changed:** code fix PR, CLAUDE.md line, skill rule, hook, band, runbook.
- **Guard added:** eval `evals/cases/<name>.json` / hook / CI check (every lesson should leave a deterministic guard).
- **Watch for:** the signal that would show it coming back.
