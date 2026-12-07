# Continuous evals for the agent configuration

`CLAUDE.md`, skills, hooks, agents and commands are code: a "small wording change" can make Claude stop running
the tests or start editing the wrong files. Evals catch that, the way unit tests catch regressions in code.

## A case = one real task
`cases/<name>.json`, one per file:

| Field | Meaning |
|---|---|
| `name` | kebab-case id |
| `source` | where it came from: merged PR, incident change id, "Things Claude gets wrong" line |
| `from` | commit to start from (the state *before* the fix). `HEAD` = current commit |
| `prompt` | the task, phrased as the original requester asked it (no hints at the answer) |
| `may_change` | path prefixes the agent may touch; anything else fails the case |
| `allowed_tools` | optional; `--allowedTools` for the run (default: Read,Grep,Glob,Edit,Write,Bash(node *),Bash(git status*),Bash(git diff*)) |
| `checks` | `[{ "name", "run" }]` shell commands run in the result tree; exit 0 = pass. Prefer `node` for portability |
| `disabled` | optional `true` for templates / quarantined cases (give a `reason`) |

## Run
```powershell
node evals/run.mjs --validate                 # schema check only, no tokens
node evals/run.mjs                            # every enabled case (needs claude CLI + credentials)
node evals/run.mjs evals/cases/<name>.json    # one case
node evals/run.mjs --changed-only --base origin/main   # CI mode: skip if no agent config changed
```

For each case `run.mjs` creates a scratch git worktree at `from` under `evals/.runs/`, copies in the **configuration
under test** from your checkout (`CLAUDE.md`, `REVIEW.md`, `.claude/`, `sdlc.config.json`, `templates/`, `scripts/`),
commits it there, runs `claude -p "<prompt>" --output-format json --allowedTools …`, and hands the result to
`check.mjs`, which fails the case if the run errored, touched a path outside `may_change`, or any check failed.

**Never add `--bare`**: it skips CLAUDE.md, skills and hooks — the very things under test.

## CI
`.github/workflows/agent-evals.yml` runs on every PR (no `paths:` filter, so it can be a *required* check; it exits
green quickly when no agent configuration changed) and nightly at 02:00 UTC against everything.

## Where cases come from
- every production incident the team owned (`/eval-add <incident-id>`),
- every fixed bug where Claude was involved,
- every line in CLAUDE.md → "Things Claude gets wrong",
- real recent tasks that represent everyday work.

Aim for at least 5 real cases before making the check required; grow it with every incident.
