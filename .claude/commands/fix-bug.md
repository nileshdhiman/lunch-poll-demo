---
description: "Stage 4 Test: failing-test-first bug fix: reproduce as a test, commit it, lock tests, fix the code"
argument-hint: "<bug description | ticket id | change-id>"
---

Fix this bug with the failing-test-first flow: $ARGUMENTS

1. **Understand**: read the report (and the ticket via its connector if an id is given, see `tracker-sync`), the
   Sentry issue and stack trace if one is linked, `lessons.md`, and the relevant code.
2. **Reproduce as a test**: write the smallest test that reproduces the bug. Run it. Confirm it **fails, and for
   the expected reason** (paste the failure). If it fails for another reason, fix the test until it fails for the
   right one. If you can't reproduce it, stop and report what you tried.
3. **Commit the failing test** on a branch `fix/<slug>`: `[fix/<slug>] failing test for <bug>`.
4. **Lock the tests**: `node scripts/test-lock.mjs on "<bug summary>" <test file path(s)>`. From now on the
   test-lock hook blocks edits to those test files.
5. **Fix the code** until the new test and the whole suite pass. Do not edit the test. If you become convinced the
   test is wrong, stop and explain to the engineer instead of working around the lock.
6. Run build/test/lint and paste the output. Then `node scripts/test-lock.mjs off`.
7. Commit the fix, then propose an eval for this bug class (`/eval-add`) and, if it reached production, a lesson (`/lessons`).
