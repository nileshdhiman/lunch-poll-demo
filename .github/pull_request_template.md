## Change
Change id: `<YYYY-MM-DD-slug>`
- Intent: `changes/<id>/intent.md`
- Spec: `changes/<id>/spec.md`
- Plan: `changes/<id>/plan.md`
- Tracker: <ticket or n/a>

## What and why
<!-- Two or three sentences in product terms. -->

## Requirements → proof
| Requirement | Proof (test / check / screenshot) | Result |
|---|---|---|
| R1 | | |

## Evidence
<!-- Literal output, trimmed to the relevant lines: build, test, lint, check-policy. -->
```
```

## Verifier report
<!-- Paste the verifier subagent's report (VERIFIED / NOT VERIFIED). -->

## Departures from plan.md
- none

## Checklist
- [ ] plan.md updated in the same commit as any departure
- [ ] No test was skipped, deleted or weakened
- [ ] `node scripts/check-policy.mjs` passes
- [ ] Eval added if this fixes an incident or a repeated agent mistake

<!-- Approval: a human code owner approves. The AI review informs; it never approves. -->
