# GitHub connector

GitHub's official MCP server (remote). Repos, issues, pull requests, reviews and Actions runs as tools.

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 1 Plan | `/intent` | Read the issue an idea came from (tracker = `github`); open the intent PR |
| 3 Build | `/build` | Open the PR with the evidence |
| 4 Test / 5 Deploy | `/sweep-pr`, `/review`, `/status` | Read PR state, failing checks, unresolved threads; post review comments |
| 6 Maintain | `/incident` | Read recent merges and failed runs |

`gh` CLI remains the fallback when the connector isn't signed in.

## Enable and sign in
```powershell
node scripts/mcp.mjs enable github
[Environment]::SetEnvironmentVariable("GITHUB_PAT", "<fine-grained token>", "User")   # then reopen the terminal
```
Create a **fine-grained personal access token** limited to the repositories you work on, with: Contents read/write,
Pull requests read/write, Issues read/write, Actions read, Metadata read. Do **not** grant Administration (branch
protection) or Workflows write. OAuth also works in clients that support GitHub's OAuth flow; then remove the
`Authorization` header.

Toolsets are chosen with the `X-MCP-Toolsets` header (default here: `repos,issues,pull_requests,actions`). Enable only
what you need. A read-only mode exists for reviewers' machines — see GitHub's docs.

## Guard (mcp-guard.mjs)
| Action | Decision |
|---|---|
| Get/list/search anything | pass |
| Merge a pull request | **deny** |
| Submit a review with `APPROVE` | **deny** |
| Create/update/delete files or push to `main`, `master`, `release/*` | **deny** |
| Branch protection / rulesets | **deny** |
| Create PR, comment, create issue, push to a feature branch, re-run a workflow | ask |

## Network
`api.githubcopilot.com`, `github.com`, `api.github.com` (add to sandbox `network.allowedDomains` / managed `allowedMcpServers`).

## Troubleshooting
- `401`: `GITHUB_PAT` isn't set in the environment Claude Code started from, or the token expired.
- Tool missing: its toolset isn't in `X-MCP-Toolsets`.
- Docs: <https://github.com/github/github-mcp-server> · <https://docs.github.com/en/copilot/how-tos/provide-context/use-mcp-in-your-ide/configure-toolsets>
