# REVIEW.md

Review policy for AI pull-request review (managed Claude Code Review, `claude-code-action`, or `/review`).
Owned by the tech lead; tuned monthly by rating a sample of findings. Findings inform the human reviewer —
**they never approve or block a PR on their own.** The code owner approves.

## Context to load
For every PR, read the linked `changes/<id>/intent.md`, `spec.md` and `plan.md` (the PR body links them).
Review the diff against what they promise, not against your own idea of the feature.

## Passes
Run three passes and tag each finding with its pass:

1. **[Bugs]** Logic errors, unhandled errors, race conditions, broken edge cases, resource leaks,
   behaviour that contradicts `spec.md` requirements (cite R-numbers).
2. **[Security]** Injection, authn/authz gaps, secrets in code or logs, PII reaching logs or error messages,
   unsafe deserialization, missing input validation, dependency risks. Apply the `security-policy` and
   `secure-api-review` skills.
3. **[Compliance]** Departures from `plan.md` that are not recorded in it, missing tests named in `plan.md` → Proof,
   violations of the `compliance-policy` and `brand-ux` skills, missing change-id in commits.

## What Important means here
Mark a finding **Important** only if it would: break existing behaviour, leak data or credentials,
or breach a written policy. Everything else is **Minor** or **Nit**.

## Cap the nits
Report at most 5 nits. Summarise the rest as a single count ("+N further nits not listed").

## Do not report
- Generated code (paths in `sdlc.config.json` → `paths.generated`, e.g. `src/gen/`).
- Anything CI already enforces (formatting, lint rules, type errors).
- Style preferences not written down in `CLAUDE.md` → Conventions.

## Output
End the review with one machine-readable line so CI can count it:

```
REVIEW_TALLY important=<n> minor=<n> nits=<n> plan_drift=<yes|no>
```
