# Prompt library

Every prompt below is already wired into a slash command in `.claude/commands/`. They're listed here so people
can use them in claude.ai / Cowork, adapt them, or paste them into CI. Paraphrased from the playbook.

## Stage 1 — Plan
**Originator brainstorm (claude.ai, Cowork or `/intent`):**
> I want to capture an idea as an intent for our product. Act as a business analyst. Ask me about scope, users,
> constraints and how we'd know it worked — a few questions at a time — until you can fill our intent template
> without guessing. Don't propose a solution. Then write `intent.md` from the template in my own words and let me
> correct it.

Tips for originators: say what you can't do today, who is affected, what better looks like, what's out of scope.

## Stage 2 — Design
**Spec (`/spec`):**
> Read the attached `intent.md` and produce a requirements and design spec for integrating it into the existing
> codebase. Apply the available skills so the result conforms to our brand, security, compliance and UX standards.
> Document it fully as `spec.md`, ready to hand to engineering. Put areas of concern first and describe them
> clearly, especially where policies contradict each other.

## Stage 3 — Build
**Plan (`/plan`, in plan mode):**
> Here are `intent.md` and `spec.md`. Interview me about anything unclear, then propose an implementation plan
> that names the files that change, the order of work, and the tests that prove each requirement.

**Interrogate the plan:**
> What could this change break? Which step is riskiest, and why? What options did you choose not to take?
> Would someone who never saw this conversation be able to implement it from the plan alone?

**Build (`/build`):**
> Implement the accepted `plan.md` step by step. After each step run build, test and lint and fix what breaks. If
> you depart from the plan, update `plan.md` in the same commit. When done, run the verifier subagent and open a PR
> that links intent, spec and plan and pastes the evidence.

## Stage 4 — Test
**Verification block (in CLAUDE.md):**
> Build with `<build>` (must end with "<healthy line>"); test with `<test>` (all green; never skip or delete a
> failing test); lint with `<lint>` (zero warnings). Run all three before reporting done and paste the output. If a
> test fails, fix the code, not the test.

**Bug fix (`/fix-bug`):**
> Reproduce this bug as a failing test. Run it and confirm it fails for the expected reason. Commit the test. Then
> fix the code so it passes, without editing the test.

**UI loop:**
> Implement, take a screenshot, compare it to the mock, adjust. Repeat until it matches (usually 2–3 rounds).

**Verifier subagent:**
> Start the app, exercise the changed behaviour and its two nearest neighbouring flows, report exactly what you ran
> and what you saw, flag any mismatch with `plan.md`. Fix nothing.

## Stage 5 — Deploy
**Review (`/review`, CI):**
> Review this PR against `REVIEW.md`, the linked `spec.md` and `plan.md`. Run the Bugs, Security and Compliance
> passes, rank findings by severity, cap nits at 5, end with the tally line.

**On a review comment:** `@claude <what to change>` — Claude addresses it and pushes a fix.

**Sweep (`/sweep-pr`):**
> Sweep this PR's unresolved review comments and failing checks. Fix each, push, and repeat until the PR is green
> and waits only on code-owner approval.

**CI triage (on build failure):**
> Read the build log at `out/build.log`. Identify the most likely cause, say whether it looks flaky or real, and
> write a three-line summary for the PR thread.

## Stage 6 — Maintain
**Diagnosis (`/incident`, read-only):**
> Investigate this anomaly using read-only tools. Write your finding as an `intent.md` in our Stage 1 format:
> the anomaly and its evidence, your diagnosis with confidence, action already taken, proposed outcome, affected
> systems, and open questions. Read `lessons.md` first.

## Skill body pattern
> 1. Rule … — checked by `<script>`. 2. Rule … — checked by `<script>`.
> **Required:** run `<script>` and include its output in your summary.
