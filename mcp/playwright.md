# Playwright connector

Microsoft's Playwright MCP server (`@playwright/mcp`): Claude drives a real browser through accessibility snapshots
and screenshots. Runs locally; needs Node.js 20+.

## Where the loop uses it
| Stage | Command | Used for |
|---|---|---|
| 3 Build / 4 Test | `/build`, `/verify` | The UI loop: implement → open the page → screenshot → compare with the spec/mock → adjust |
| 4 Test | `verifier` subagent | Exercise the changed flow and its two neighbouring flows in the browser |
| 6 Maintain | `/incident` | Reproduce a user-reported UI problem on a local or dev build |

## Enable
```powershell
node scripts/mcp.mjs enable playwright
```
It's launched through `mcp/run-npx.mjs` so the same config works on Windows and macOS/Linux. The first start downloads
the package; if a browser is missing, Claude can call the server's install tool or you run `npx playwright install chromium`.

## Rules
- Point it at **local or dev** URLs only. Never log in to production with real accounts, never enter real credentials
  or payment data (test accounts from the project's seed/fixture files only).
- Save evidence screenshots under `changes/<id>/evidence/` and reference them in the PR.
- The guard leaves Playwright tools alone (`guard: off` in the catalog); the browser is local.

## Troubleshooting
- Server doesn't start on Windows: check `node --version` ≥ 20 and that `npx` works in a new terminal.
- Headless by default in CI; pass `--headless` / `--browser` options in the catalog `args` if you need them.
- Docs: <https://playwright.dev/mcp/clients/claude-code> · <https://github.com/microsoft/playwright-mcp>
