# Stage 2 — Design: requirements and design as `spec.md`

**Owner:** product owner reviews (does not write it). Policy owners and the tech lead resolve flagged concerns.
**Input:** accepted `intent.md` + the org's policy skills (security, compliance, brand/UX, API).
**Output:** `changes/<id>/spec.md`, committed next to the intent.
**Gate:** product owner decides whether it goes to Build — **always a human call.** Every area of concern must be
resolved (with its policy owner) before engineering sees it.
**Command:** `/spec <id>`  ·  Template: [templates/spec.md](../templates/spec.md)

## How
1. A session with the policy skills loaded reads `intent.md` and the relevant code, and writes `spec.md`:
   numbered requirements (R1, R2 …), design that fits the existing codebase, acceptance criteria, and
   **areas of concern first** — especially where policies contradict each other.
2. Front-end work can be mocked in Claude Design and exported; link mocks from the spec.
3. Claude opens a PR. The product owner works through each concern with its policy owner
   (owners listed in `sdlc.config.json` → `owners.policyOwners`) and records the resolution in the table.
4. Merge = accepted. Accepting the spec is what starts plan mode in Build.

## Automation path (do it in this order)
1. **By hand:** run `/spec` interactively until the output is consistently good.
2. **Codify:** the prompt is already a slash command (`.claude/commands/spec.md`); distribute org-wide via a plugin if needed.
3. **Non-interactive:** `.github/workflows/spec-on-intent.yml` runs `claude -p "/spec <id>"` when an
   `intent.md` is merged and opens the spec as a PR. A human still accepts it.

## Policy skills
`.claude/skills/security-policy`, `compliance-policy`, `brand-ux`, `secure-api-review`. Each has a policy owner
who signs off changes to it. A skill is an **advisory** control; anything that must hold gets a hook or CI check
too (e.g. `scripts/check-policy.mjs`).

## Metrics
- Leading: time from `intent.md` commit to `spec.md` commit.
- Lagging: `spec.md` commits after the first `plan.md` commit (rework once build has started).
