#!/usr/bin/env node
// Cross-platform launcher for stdio MCP servers published on npm.
// On native Windows, `npx` is a .cmd shim that Claude Code can't spawn directly (it needs `cmd /c`);
// on macOS/Linux `cmd` doesn't exist. Routing through node keeps one .mcp.json that works everywhere.
// Usage in .mcp.json: { "command": "node", "args": ["mcp/run-npx.mjs", "@playwright/mcp@latest"] }
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
if (!args.length) {
  process.stderr.write('Usage: node mcp/run-npx.mjs <package> [args...]\n');
  process.exit(1);
}
// Windows needs a shell to run npx.cmd; pass one pre-quoted command string (args + shell is deprecated in Node 24).
const quote = (a) => (/^[\w@./:=,+-]+$/.test(a) ? a : `"${a.replace(/"/g, '\\"')}"`);
const child =
  process.platform === 'win32'
    ? spawn(['npx', ...args].map(quote).join(' '), { stdio: 'inherit', shell: true })
    : spawn('npx', args, { stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('error', (e) => {
  process.stderr.write(`run-npx: could not start npx (${e.message}). Is Node.js on PATH?\n`);
  process.exit(1);
});
child.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 0));
