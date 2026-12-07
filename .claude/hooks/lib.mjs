// Shared helpers for the SDLC hooks. Node >= 18, no dependencies, works on Windows/macOS/Linux.
// Hooks receive the tool call as JSON on stdin and answer with a PreToolUse permission decision on stdout.
import { readFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, relative, isAbsolute, dirname, basename } from 'node:path';

export const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();

export function readInput() {
  try {
    const raw = readFileSync(0, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

let cachedConfig;
export function loadConfig() {
  if (cachedConfig) return cachedConfig;
  const p = join(projectDir, 'sdlc.config.json');
  try {
    cachedConfig = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
  } catch {
    cachedConfig = {};
  }
  return cachedConfig;
}

/** Path relative to the project, forward slashes. Returns null for paths outside the project. */
export function relPath(filePath) {
  if (!filePath) return null;
  const abs = isAbsolute(filePath) ? filePath : join(projectDir, filePath);
  const rel = relative(projectDir, abs).split('\\').join('/');
  if (rel.startsWith('../') || rel === '..') return null;
  return rel;
}

/** gitignore-flavoured glob: a pattern without "/" matches the basename anywhere. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if ('\\^$+.()|{}[]'.includes(c)) re += '\\' + c;
    else re += c;
  }
  return new RegExp('^' + re + '$', 'i');
}

export function matchesAny(rel, globs = []) {
  if (!rel) return false;
  const base = basename(rel);
  return globs.some((g) => (g.includes('/') ? globToRegExp(g).test(rel) : globToRegExp(g).test(base)));
}

/** File paths a tool call would touch. */
export function targetPaths(input) {
  const ti = input.tool_input || {};
  const out = [];
  for (const k of ['file_path', 'notebook_path', 'path']) if (typeof ti[k] === 'string') out.push(ti[k]);
  if (Array.isArray(ti.edits)) for (const e of ti.edits) if (e && typeof e.file_path === 'string') out.push(e.file_path);
  return out;
}

export function logDecision(hook, decision, reason, input) {
  try {
    const cfg = loadConfig();
    const file = join(projectDir, cfg.telemetry?.hookDecisionLog || '.claude/logs/hook-decisions.jsonl');
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(
      file,
      JSON.stringify({
        ts: new Date().toISOString(),
        hook,
        decision,
        reason,
        tool: input?.tool_name,
        session: input?.session_id,
      }) + '\n',
    );
  } catch {
    /* logging must never break a hook */
  }
}

/** Emit a PreToolUse decision ("allow" | "ask" | "deny") and exit. */
export function decide(hook, decision, reason, input) {
  logDecision(hook, decision, reason, input);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: `[${hook}] ${reason}`,
      },
    }),
  );
  process.exit(0);
}

/** No opinion: let normal permission rules apply. */
export function pass() {
  process.exit(0);
}
