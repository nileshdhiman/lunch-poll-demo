---
name: intent-writing
description: The organisation's intent.md template and how to fill it. Use whenever someone describes an idea, a pain point, a feature request or a ticket and wants it "written up", or when creating or editing any changes/<id>/intent.md.
---

# Writing an intent.md

The intent is a **proto-spec in the originator's own words**. It says what is wanted and why, never how.

## Rules
1. Use `templates/intent.md` exactly: header (Author, Date, Status, Change id, Source, Tracker) and the sections
   Problem, Proposed outcome, Affected users and systems, Constraints, Out of scope, Open questions.
2. Ask analyst questions before writing — scope, users, constraints, success — two or three at a time.
3. Keep the originator's vocabulary. Don't upgrade "the export is slow" into "optimise the ETL pipeline".
4. No solution design, no technology choices, no estimates. If the originator volunteers a solution, record it
   under Open questions as "Originator suggests: …".
5. Proposed outcome must include an **observable success signal** (a number, a behaviour, a complaint that stops).
6. Anything uncertain becomes an Open question, not an assumption.
7. Length: one screen. If it's longer, it's probably several intents — offer to split.
8. Status starts as `draft`. Only the product owner sets `accepted` / `rejected` (by merging/closing the PR).

## Check before committing
- Every template section is present and non-empty (Out of scope may say "nothing excluded yet").
- The originator has read the final version and confirmed it says what they mean.
