# Hooks: guardrails and approval gates

Hooks are wired in `.claude/settings.json` and implemented in Node (`.claude/hooks/*.mjs`), so they run identically
on Windows, macOS and Linux without bash or WSL. Each reads the tool call as JSON on stdin and answers with a
`PreToolUse` permission decision (`allow` / `ask` / `deny` plus a reason Claude sees). Every decision is appended to
`.claude/logs/hook-decisions.jsonl` (git-ignored).

| Hook | Event / matcher | Enforces | Configure in `sdlc.config.json` |
|---|---|---|---|
| `session-context.mjs` | SessionStart | Tells Claude which changes are open and whether the test lock is on | `paths.changes` |
| `protect-paths.mjs` | PreToolUse `Edit\|Write\|MultiEdit\|NotebookEdit` | No agent edits to hooks, settings, workflows, CODEOWNERS, migrations… | `paths.protected` |
| `secrets-guard.mjs` | PreToolUse `Read\|Edit\|Write\|MultiEdit\|Bash\|Grep` | No reading secret files, no writing credential-looking strings, no env dumps | `paths.secretFiles` |
| `test-lock.mjs` | PreToolUse edits + `Bash` | During `/fix-bug`, test files are read-only | `paths.testGlobs`; lock via `scripts/test-lock.mjs` |
| `git-guard.mjs` | PreToolUse `Bash` | No push to main/release branches, no force-push, no `--no-verify`, never approve or merge PRs | n/a (edit the script) |
| `release-gate.mjs` | PreToolUse `Bash`, `mcp__.*` | dev allow · staging ask · production deny without a committed release-manager approval | `gates.environments`, `gates.releaseApproval` |
| `mcp-guard.mjs` | PreToolUse `mcp__.*` | For catalog connectors (GitHub, ADO, Jira/Confluence, Figma, Sentry, Slack): deny merge/auto-complete PR, approve review, write to protected branches, change branch protection; ask before other writes; reads pass. See [mcp.md](mcp.md) | `mcp/catalog.json` (`guard: on/off`) |
| `post-edit-format.mjs` | PostToolUse `Edit\|Write\|MultiEdit` | Formats just the changed file; failures go back to Claude | `commands.format` (`{file}` placeholder) |

## Unlocking protected paths
Protected paths are changed by humans (their code owner reviews). To let Claude edit them for one session, start it
with the variable set:

```powershell
$env:SDLC_UNLOCK_PROTECTED = "1"; claude
```

## Limits (why CI checks still matter)
- A `Bash` matcher sees the command text, not its effects: a script that rewrites a file can slip past.
  `scripts/check-policy.mjs` and the CI workflows are the backstop.
- Project hooks can be switched off locally (`disableAllHooks` in `settings.local.json`). For must-hold gates in
  regulated environments, deploy them via **managed settings** with `allowManagedHooksOnly` (see
  `managed-settings/`). Then the managed copy is the one that counts.
- Hooks load from the folder a session starts in. Start Claude Code at the repo root.

## Adding a hook
1. Write `.claude/hooks/<name>.mjs` using `lib.mjs` (`readInput`, `decide`, `pass`).
2. Wire it in `.claude/settings.json`.
3. Add a case to `scripts/test-hooks.mjs` and run `node scripts/test-hooks.mjs`.
4. Add an eval if it changes agent behaviour.
