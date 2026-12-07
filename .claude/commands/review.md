---
description: "Stage 5 Deploy: AI review of a PR/branch/diff against REVIEW.md, spec.md and plan.md, with a machine-readable tally"
argument-hint: "[PR number | branch | (empty = current diff)]"
---

Review: $ARGUMENTS (empty = the current branch against the default branch).

1. Get the diff (the GitHub/Azure DevOps connector or `gh pr diff <n>` for a PR, otherwise `git diff <default>...HEAD`). Find the change id from the PR
   body, branch name or commit messages and read `changes/<id>/intent.md`, `spec.md`, `plan.md`.
2. Read `REVIEW.md` and follow it exactly: the three passes (Bugs, Security, Compliance), its definition of
   Important, the nit cap, and the "Do not report" list. Apply the `security-policy` and `secure-api-review` skills
   in the Security pass.
3. Check plan drift: files changed that aren't in plan.md (and aren't recorded under Departures), requirements
   without the proof plan.md promised.
4. Output findings ranked by severity, each with: `[Pass] Severity — file:line — what's wrong — why it matters —
   suggested fix`. Then the summary of further nits as a count. Then the tally line exactly as REVIEW.md specifies.
5. If running on a PR and the human asks (or in CI), post the review as a PR comment. Never approve, never
   request-changes as a blocking review, never merge — findings inform the code owner, who decides.
