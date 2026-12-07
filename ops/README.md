# ops/: closing the loop (Stage 6)

| File | What |
|---|---|
| `bands.yaml` | Metrics, their baseline and rules, and what Claude may do at each tier (1σ log, 2σ diagnose read-only, 3σ propose via PR or pre-approved runbook) |
| `detect.mjs` | Deterministic detector: Western Electric rules over 30 days of hourly readings. No model involved |
| `bands.mjs` | Dependency-free reader for the YAML subset used by `bands.yaml` |
| `detect.test.mjs` | Unit tests (`node --test ops/detect.test.mjs`) |
| `collect.example.mjs` | Example collector: CI failure rate from GitHub Actions. Write one per metric source |
| `runbooks/` | Pre-approved runbooks Claude may trigger at 3σ. Anything not listed here needs a human |

Flow (`.github/workflows/maintain-bands.yml`, hourly):
`collect → detect → tier none/1σ: log → tier 2σ: claude -p "/incident …" (read-only tools from the tier) → tier 3σ: same, plus PR or runbook`.
The output is always an incident `intent.md` PR for the service owner to triage (fix now, schedule, or dismiss).
Dismissals with a reason tune the bands. Every shipped fix adds an eval.

Try it locally:
```powershell
node --test ops/detect.test.mjs
node ops/collect.example.mjs --fake 3sigma | node ops/detect.mjs ci_test_failure_rate
```
