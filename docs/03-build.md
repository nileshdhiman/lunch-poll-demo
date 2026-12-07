# Stage 3 — Build: plan mode → `plan.md` → implementation

**Owner:** engineer (tech lead or architect for higher-risk changes).
**Input:** accepted `intent.md` + `spec.md`.
**Output:** `changes/<id>/plan.md`, the code and tests, a PR.
**Gate:** the engineer **accepts the plan**. In plan mode Claude cannot edit files until then.
**Commands:** `/plan <id>`, `/build <id>`  ·  Template: [templates/plan.md](../templates/plan.md)

This stage bundles six plays: plan mode, CLAUDE.md, skills, subagents & parallel sessions, hooks as guardrails, auto mode.

## Play: plan mode as the default start
1. Start Claude Code in plan mode (`Shift+Tab` until "plan mode", or `claude --permission-mode plan`) and run `/plan <id>`.
2. Claude reads intent, spec and code, interviews you, and proposes a plan naming **files that change,
   order of work, risks, options not taken, and proof** (tests per requirement).
3. Interrogate it: *What could this break? Which step is riskiest? What did you choose not to do, and why?*
   Iterate until someone who never saw the conversation could implement from the plan alone.
4. Accept. Claude writes and commits `plan.md`. Implementation is often one pass from here.
5. If implementation departs from the plan, `plan.md` is updated **in the same commit**.

## Play: CLAUDE.md
Bootstrapped with `/init`, then cut to under a page: Commands (with healthy output), Verifying your work,
Conventions, Architecture, **Things Claude gets wrong**. Every repeated mistake earns a line — and eventually an eval.

## Play: skills as institutional knowledge
`.claude/skills/<name>/SKILL.md`: frontmatter `name` + `description` (says when it triggers), then numbered rules,
each paired with a deterministic check, and a required action ("run `node scripts/check-policy.mjs` and include
its output in your summary"). Distribute org-wide as a plugin. Policy owners sign off skill changes.

## Play: subagents and parallel sessions
- Subagents in `.claude/agents/`: **verifier** (fresh-context check, report only), **code-simplifier**,
  **researcher** (read-only exploration that keeps the main context clean), **adversarial-reviewer**.
- Parallel sessions: one task per git worktree — `claude --worktree <name>` — each on its own branch.
  Review quality must hold as concurrency rises; that is the metric.

## Play: hooks as guardrails
`.claude/settings.json` wires Node hooks (`.claude/hooks/`) that run on every tool call:
protected paths can't be edited, secrets can't be read or written, the formatter runs on changed files
after edits. Heavier checks (full test suite) belong at commit/PR time, not per edit. See [hooks.md](hooks.md).

## Play: auto mode
Once guardrails are mature and evals are green, approve the plan and let Claude apply changes without
per-edit prompts (pairs well with worktrees). Regulated orgs may disable it via managed settings
(`disableAutoMode`).

## Metrics
- Plan mode — leading: first-pass merge rate, plan-to-PR time; lagging: rework cycles, merged diff vs `plan.md`.
- CLAUDE.md — leading: repeated mistakes it should have caught; lagging: new joiner's time to first merged PR.
- Skills — leading: policy change → skill merged time; lagging: PR findings citing that policy (→ 0).
- Parallel sessions — leading: concurrent sessions per engineer with review quality held; lagging: merged changes per engineer per week vs rework.
