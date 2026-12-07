# Stage 1 — Plan: capture the idea as `intent.md`

**Owner:** originator (anyone: PM, support, sales, engineer, an alert) → **product owner** decides.
**Input:** an idea, a ticket, a customer complaint, an incident finding.
**Output:** `changes/<id>/intent.md`, committed (git records author and time).
**Gate:** product owner **accepts** (merges the PR) or **rejects** (closes it with a reason).
**Command:** `/intent [one-line idea]`  ·  Template: [templates/intent.md](../templates/intent.md)

## Why
Most rework starts with an idea that was never written down in the originator's own terms. A short,
committed proto-spec gives Design something concrete to work from and gives everyone a timestamped record.

## How
1. The originator describes the problem in plain words: what they can't do today, who is affected,
   what better looks like, what's out of scope. No formal language, no solution design.
2. Claude acts as a business analyst and asks questions about **scope, users, constraints and success**,
   one small batch at a time, until the template can be filled without guessing.
3. Claude writes `intent.md` from the template; the originator corrects it until it says what they mean.
4. Commit on a branch `intent/<id>` and open a PR assigned to the product owner.
   Non-engineers can do this from claude.ai / Cowork with the GitHub connector, or from Claude Code.
5. Product owner reviews: merge = accepted, close = rejected (reason in the PR). Merging triggers Stage 2.

## Infrastructure
- Claude access for non-engineers (claude.ai or Cowork) plus a GitHub connector — or Claude Code.
- The template, also packaged as the `intent-writing` skill so any session produces the same shape.
- An intent home under version control: `changes/` in the product repo (a separate repo only when intents span many repos).
- If a tracker is the system of record, set `tracker.sourceOfTruth` in `sdlc.config.json` (see [governance](governance.md#source-of-truth)).

## Prompt
See [prompts.md → Stage 1](prompts.md#stage-1--plan).

## Metrics
- Leading: time from first conversation to committed `intent.md` (git timestamps).
- Lagging: survival rate (share accepted into Design); changes to `intent.md` after `spec.md` exists.
