# mcp/: ready-to-go MCP connectors

MCP connectors give Claude Code live access to the tools around the loop: tickets, PRs, designs, browsers, errors,
chat. Project connectors are configured in `.mcp.json` at the repo root; this folder holds the catalog they come from
and one page per connector.

| Connector | Stages | Default | Auth | Page |
|---|---|---|---|---|
| GitHub | all | on | `GITHUB_PAT` (or OAuth) | [github.md](github.md) |
| Playwright | 4 Test | on | none | [playwright.md](playwright.md) |
| Context7 | 3 Build | on | optional `CONTEXT7_API_KEY` | [context7.md](context7.md) |
| Jira + Confluence | 1 Plan, 2 Design, 6 Maintain | tracker choice | OAuth | [atlassian.md](atlassian.md) |
| Azure DevOps | 1, 3, 4, 5, 6 | tracker choice | Entra ID OAuth / az cli | [azure-devops.md](azure-devops.md) |
| Figma | 2 Design, 3 Build | opt-in | OAuth | [figma.md](figma.md) |
| Sentry | 6 Maintain | opt-in | OAuth | [sentry.md](sentry.md) |
| Slack | 5 Deploy, 6 Maintain | opt-in (plugin) | OAuth | [slack.md](slack.md) |

## Use it

```powershell
node scripts/mcp.mjs list                       # what's available and enabled
node scripts/mcp.mjs enable atlassian sentry    # add to .mcp.json
node scripts/mcp.mjs disable figma
node scripts/mcp.mjs check                      # validate .mcp.json, report missing env vars
```

`/sdlc-setup` asks which tracker and optional connectors a project uses and runs `enable` for you.
After enabling: restart Claude Code, approve the project servers when prompted, then run `/mcp` and **Authenticate**
each OAuth connector. Each person signs in with their own account, so Claude only sees what they can see.

## Rules
- **No secrets in `.mcp.json`.** Configs use `${ENV_VAR}` references; set the variables in your user environment
  (`[Environment]::SetEnvironmentVariable("GITHUB_PAT", "<token>", "User")`) or a secret manager. `check` fails on a
  literal token.
- **`.mcp.json` and `mcp/catalog.json` are protected paths.** Adding a connector widens what the agent can reach, so
  the platform engineer reviews it (CODEOWNERS); the agent may run `scripts/mcp.mjs` only after you confirm.
- **Write actions are guarded.** `.claude/hooks/mcp-guard.mjs` denies merging PRs, approving reviews and writing to
  protected branches through any connector, and asks before every other write (create, update, comment, transition,
  send). Reads pass. Deploy/release tools go through `release-gate.mjs`. See [docs/mcp.md](../docs/mcp.md).
- **stdio servers run through `mcp/run-npx.mjs`**, so the same `.mcp.json` works on Windows, macOS and Linux.

## Add your own connector
Add an entry to `catalog.json` (copy an existing one), write `mcp/<name>.md` in the same shape as the others, enable
it, and add a case to `scripts/test-hooks.mjs` if it has write tools. Name deploy servers per environment
(`deploy-staging`, `deploy-production`) with tools named `deploy`/`release`/`rollback` so the release gate sees them.
