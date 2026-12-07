---
description: "Stage 6 Maintain: diagnose an anomaly/alert/ticket read-only and write the finding as an incident intent.md"
argument-hint: "<alert | band breach JSON | ticket id | description>"
---

Investigate: $ARGUMENTS

Stage 6 (Maintain). Your job is **diagnosis, read-only**. Do not change code, config or infrastructure.
The only actions allowed beyond reading are those the tier in `ops/bands.yaml` permits (at 3σ: open a PR into
the review gate, or trigger a runbook listed there as pre-approved).

1. Read `lessons.md` first — has this happened before?
2. Gather evidence with read-only tools: recent deploys and merges (`git log`, `gh pr list --state merged`),
   CI runs (`gh run list`, `gh run view --log-failed`, or the GitHub / Azure DevOps connector), the error and the
   release it started in from **Sentry**, the incident ticket (`tracker-sync`) and the incident channel thread from
   **Slack**, if those connectors are enabled. Use read tools only. Note timestamps. Quote only what the diagnosis
   needs and mask personal data from event payloads and messages.
3. Form a diagnosis: most likely cause, confidence (high/medium/low), what you ruled out and how.
4. Create the change folder: `node scripts/new-change.mjs "<title>" --incident` and fill
   `changes/<id>/intent.md` from `templates/incident-intent.md`: anomaly and evidence (literal), diagnosis,
   action already taken, proposed outcome, affected systems, open questions, follow-ups.
5. Commit on branch `incident/<id>` and open a PR for triage, assigned to the service owner (product owner too if
   product-facing). Triage decides: fix now, schedule, or dismiss (with a reason).
6. If a tracker is configured, link the ticket both ways (`tracker-sync`). If Slack is installed, offer to post the
   incident PR link in the incident thread; show the message and wait for a yes.

The fix, when it comes, goes through the normal loop (`/spec` or straight to `/plan` for small fixes), and ships
with `/eval-add` and `/lessons`.
