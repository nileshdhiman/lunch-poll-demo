# Runbook: quarantine-flaky-test (pre-approved)

**Pre-approved for:** `ci_test_failure_rate` at 3σ when one test accounts for the majority of failures.
**Owner:** service owner / platform engineer.

## Preconditions
1. The same test failed in ≥ 3 of the last 10 runs on main **and** passed on retry of the same commit at least once
   (evidence: `gh run view <id> --log-failed` excerpts).
2. No code under test changed in those runs (it's flaky, not broken).

## Action — always as a PR, never a direct push
1. Mark the test as quarantined with the framework's skip/flaky marker **and** a comment
   `quarantined: <incident id>, owner @..., revisit by <date + 14 days>`.
2. Open a PR `[<incident-id>] quarantine flaky test <name>` into the review gate. The code owner approves.

## revert-last-merge (also pre-approved, same tier)
If failures started at a specific merge and are not flaky: open a revert PR (`git revert -m 1 <merge sha>` on a
branch, `gh pr create`). Never push the revert directly.
