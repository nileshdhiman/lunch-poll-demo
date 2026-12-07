# changes/: the intent home

One folder per change: `changes/<YYYY-MM-DD-slug>/` (incidents: `<YYYY-MM-DD-inc-slug>/`).

```
changes/2026-12-05-cancelled-customers-export/
  intent.md     Stage 1: what and why, in the originator's words   (product owner accepts)
  spec.md       Stage 2: requirements + design, concerns first      (product owner accepts)
  plan.md       Stage 3: files, order of work, risks, proof         (engineer accepts)
  evidence/     optional screenshots / logs
```

- Create: `/intent` or `node scripts/new-change.mjs "<title>"`.
- See where everything is: `/status` or `node scripts/status.mjs`.
- `_example/` is a complete worked example of the chain. Folders starting with `_` are ignored by the tooling.
- Never delete a change folder: rejected and dismissed changes stay as the record of the decision.
