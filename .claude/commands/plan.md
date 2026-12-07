---
description: "Stage 3 Build entry: in plan mode, interview the engineer against an accepted spec and commit plan.md"
argument-hint: "<change-id>"
---

Stage 3 (Build) entry for change `$ARGUMENTS`. This must run in **plan mode**. If you are not in plan mode, tell the
engineer to press Shift+Tab until "plan mode" is shown (or restart with `claude --permission-mode plan`) and stop.

1. Read `changes/$ARGUMENTS/intent.md` and `spec.md`. The spec must be accepted (Status `accepted` or merged) and
   every area of concern resolved; if not, stop and list what's open.
2. Read `CLAUDE.md`, `lessons.md`, and the code the spec touches. Use the `researcher` subagent for wide searches.
3. **Interview the engineer** about anything the spec leaves to engineering: approach choices, risky areas,
   test strategy, migration order. A few questions at a time.
4. Propose the plan in the shape of `templates/plan.md`: files that change (with the requirement each serves),
   order of work (citing R-numbers), risks (citing spec concerns), options not taken, and **proof** — which test or
   check proves each requirement.
5. Pre-empt the interrogation and answer it in the plan: *What could this change break? Which step is riskiest?
   What options did you choose not to take?* Iterate with the engineer until someone who never saw this
   conversation could implement from the plan alone.
6. When the engineer accepts the plan (exits plan mode with approval), write `changes/$ARGUMENTS/plan.md`
   (Status: accepted, "Accepted by" filled with the engineer's handle) and commit it on branch `change/$ARGUMENTS`
   with `[$ARGUMENTS] plan: <title>`.

Next: `/build $ARGUMENTS`. For parallel work, suggest one worktree per task: `claude --worktree $ARGUMENTS`.
