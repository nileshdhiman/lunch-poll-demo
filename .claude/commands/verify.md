---
description: "Stage 4 Test: run the configured checks with quantified targets and prove the change works (evidence, not claims)"
argument-hint: "[change-id]"
---

Verify the current work. Optional change id: $ARGUMENTS

1. Read `sdlc.config.json → commands` and `healthyOutput`. Run, in order: build, test, lint, and integrationTest if
   configured. Targets: build ends with the healthy line, **all** tests green, **zero** lint warnings.
   Paste the literal last ~20 lines of each, plus the exit code.
2. If a change id is given, check every requirement in `changes/<id>/plan.md → Proof` has a test that ran and
   passed; list any requirement without proof.
3. Run `node scripts/check-policy.mjs` and paste the result.
4. For UI changes: start the app, use the **Playwright** connector to open and screenshot the changed screens (local
   or dev URLs only, test accounts only), compare with the spec and the **Figma** frame if linked, save screenshots
   under `changes/<id>/evidence/`, and report differences.
5. Run the `verifier` subagent for a fresh-context check of the changed behaviour and two neighbouring flows.

Report a table: check | command | result | evidence. Say "verified" only if every row passed. If anything failed,
fix the code (not the tests) and run the whole sequence again.
