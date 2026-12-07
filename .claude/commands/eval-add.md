---
description: "Stage 4 Test: turn an incident, fixed bug, or real task into a permanent eval case for the agent configuration"
argument-hint: "<PR number | incident change-id | description>"
---

Create a continuous-eval case from: $ARGUMENTS

An eval checks that our **agent configuration** (CLAUDE.md, skills, hooks, agents, commands) still makes Claude do
the right thing on a real task. Read `evals/README.md` first.

1. Find the source: the merged PR or the incident's `changes/<id>/` folder, and the commit **before** the fix
   (`from`). The task must be reproducible from that commit.
2. Write the `prompt` as the original requester would have asked it — not a hint at the answer.
3. Set `may_change` to the folders a correct fix is allowed to touch.
4. Write `checks`: deterministic commands (cross-platform, prefer `node`) that pass only when the task was done
   right — e.g. the regression test from the fix, a grep that a forbidden pattern is absent, a policy script.
   Include at least one check that would have **failed** on the bad behaviour.
5. Save as `evals/cases/<kebab-name>.json` (copy the shape of `evals/cases/example-no-pii-in-logs.json`).
6. Validate: `node evals/run.mjs --validate evals/cases/<name>.json`. If `claude` is available locally and the
   human agrees (it costs tokens), run it once: `node evals/run.mjs evals/cases/<name>.json`.
7. Commit `[evals] add <name> (from <source>)`. If it came from a "Things Claude gets wrong" line in CLAUDE.md,
   say so in the commit body.
