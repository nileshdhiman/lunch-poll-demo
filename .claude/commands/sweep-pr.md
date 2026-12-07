---
description: "Stage 5 Deploy: sweep a PR's unresolved review comments and failing checks, fix, push, repeat until green"
argument-hint: "[PR number] (default: PR for current branch)"
---

Get PR $ARGUMENTS to green so it waits only on code-owner approval.

Use the GitHub connector (or the Azure DevOps connector when the repo lives there) for PR, thread and check data
when it's enabled; the `gh` commands below are the fallback.

Loop (max 5 rounds; stop early if nothing changes between rounds):
1. `gh pr view $ARGUMENTS --json number,headRefName,reviewDecision,statusCheckRollup,url` and
   `gh pr checks $ARGUMENTS`. Collect unresolved review threads
   (`gh api graphql` on `reviewThreads(isResolved:false)`) and failing checks (`gh run view <id> --log-failed`).
2. For each failing check: diagnose from the log (flaky vs real). Fix real failures in code; for a suspected
   flaky test, rerun once (`gh run rerun <id> --failed`) and report it — never disable or skip the test.
3. For each unresolved comment: if it's correct, fix it; if you disagree, reply on the thread explaining why and
   leave it for the human. Never resolve a thread you didn't fix.
4. Keep `plan.md` in sync with any change of approach. Run build/test/lint locally before pushing.
5. Commit `[<change-id>] address review: <summary>` and push to the PR branch (never to main, never force-push).

Finish with a table: item | action | result, and the PR's state. You never approve or merge.
