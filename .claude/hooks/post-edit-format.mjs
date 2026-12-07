// PostToolUse (Edit|Write|MultiEdit): run the project formatter on just the changed file.
// Configure sdlc.config.json commands.format, using {file} as the placeholder, e.g. "npx prettier --write {file}".
// Fast, scoped checks only — the full test suite belongs at commit/PR time.
import { execSync } from 'node:child_process';
import { readInput, loadConfig, relPath, matchesAny, targetPaths, projectDir } from './lib.mjs';

const input = readInput();
const cfg = loadConfig();
const fmt = cfg.commands?.format;
if (!fmt) process.exit(0);

for (const p of targetPaths(input)) {
  const rel = relPath(p);
  if (!rel || matchesAny(rel, cfg.paths?.generated || []) || /\.(md|json|ya?ml|lock)$/i.test(rel) && !fmt.includes('prettier')) continue;
  const command = fmt.includes('{file}') ? fmt.split('{file}').join(`"${rel}"`) : `${fmt} "${rel}"`;
  try {
    execSync(command, { cwd: projectDir, stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
  } catch (e) {
    // Exit 2 on PostToolUse feeds stderr back to Claude so it can fix the problem.
    const out = `${e.stdout || ''}${e.stderr || ''}`.toString().slice(-2000);
    process.stderr.write(`[post-edit-format] "${command}" failed on ${rel}:\n${out}\n`);
    process.exit(2);
  }
}
process.exit(0);
