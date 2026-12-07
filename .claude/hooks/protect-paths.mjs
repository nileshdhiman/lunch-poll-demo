// PreToolUse (Edit|Write|MultiEdit|NotebookEdit): block agent edits to protected paths
// (hooks, settings, workflows, CODEOWNERS, migrations… — see sdlc.config.json paths.protected).
// A human who really wants Claude to edit them starts the session with SDLC_UNLOCK_PROTECTED=1.
import { readInput, loadConfig, relPath, matchesAny, targetPaths, decide, pass } from './lib.mjs';

const input = readInput();
const cfg = loadConfig();
const protectedGlobs = cfg.paths?.protected || [];

if (process.env.SDLC_UNLOCK_PROTECTED === '1') pass();

for (const p of targetPaths(input)) {
  const rel = relPath(p);
  if (rel && matchesAny(rel, protectedGlobs)) {
    decide(
      'protect-paths',
      'deny',
      `${rel} is a protected path (sdlc.config.json → paths.protected). Changes to it go through its code owner. ` +
        'Describe the change you need in your summary instead of editing it.',
      input,
    );
  }
}
pass();
