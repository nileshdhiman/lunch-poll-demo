# Sentry connector

Sentry's hosted MCP server: issues, events, stack traces, releases and (where enabled) Seer root-cause analysis.

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 6 Maintain | `/incident` | Read the issue, its events and the release it started in; paste evidence into the incident `intent.md` |
| 4 Test | `/fix-bug` | Turn a Sentry stack trace into the failing test |
| 5 Deploy | `/release` | Check new errors in staging before asking for production authorization |
| 6 Maintain | `ops/` collectors | A Sentry error-rate collector can feed `ops/bands.yaml` (write one per `ops/collect.example.mjs`) |

## Enable and sign in
```powershell
node scripts/mcp.mjs enable sentry
```
Restart Claude Code, `/mcp` → **sentry → Authenticate**. Sentry also publishes a plugin with a Sentry subagent:
`claude plugin marketplace add getsentry/sentry-mcp` then `claude plugin install sentry-mcp@sentry-mcp`.

## Guard (mcp-guard.mjs)
| Action | Decision |
|---|---|
| Find/get issues, events, releases, traces | pass |
| Update/resolve/assign issues, create projects or keys | ask |

## Rules
- Event payloads can contain personal data: quote only what the diagnosis needs, mask emails/IPs/names, never copy
  payloads into tickets, PRs or `lessons.md`.
- Resolving an issue is the service owner's call after the fix ships.

## Network
`mcp.sentry.dev`, `sentry.io` (self-hosted Sentry: use their stdio server and your host).

## Troubleshooting
- Wrong org: re-run `/mcp` → sentry → re-authenticate to switch accounts.
- Docs: <https://docs.sentry.io/product/sentry-mcp>
