// PreToolUse (Read|Edit|Write|MultiEdit|Bash|Grep): keep credentials out of the session and out of diffs.
// - deny reading/editing secret files (sdlc.config.json paths.secretFiles)
// - deny writing content that looks like a credential
// - deny shell commands that print secret files or the environment
import { readInput, loadConfig, relPath, matchesAny, targetPaths, decide, pass } from './lib.mjs';

const input = readInput();
const cfg = loadConfig();
const secretGlobs = cfg.paths?.secretFiles || ['.env', '.env.*', '**/secrets/**'];
const allowedExamples = /\.(example|sample|template)$/i;
const tool = input.tool_name || '';
const ti = input.tool_input || {};

const SECRET_PATTERNS = [
  [/AKIA[0-9A-Z]{16}/, 'AWS access key id'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{60,}\b/, 'GitHub fine-grained token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'Anthropic API key'],
  [/\bsk-[A-Za-z0-9]{32,}\b/, 'API secret key'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'Google API key'],
  [/(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["'][^"'\s]{12,}["']/i, 'hard-coded credential'],
];

// 1. Secret files
for (const p of targetPaths(input)) {
  const rel = relPath(p) ?? p.split('\\').join('/');
  if (matchesAny(rel, secretGlobs) && !allowedExamples.test(rel)) {
    decide('secrets-guard', 'deny', `${rel} is a secret file. Use the *.example file or ask a human for the value's name, never its content.`, input);
  }
}

// 2. Credential-looking content being written
if (/^(Edit|Write|MultiEdit)$/.test(tool)) {
  const chunks = [ti.content, ti.new_string, ...(Array.isArray(ti.edits) ? ti.edits.map((e) => e?.new_string) : [])].filter(
    (s) => typeof s === 'string',
  );
  for (const text of chunks) {
    for (const [re, label] of SECRET_PATTERNS) {
      if (re.test(text)) {
        decide('secrets-guard', 'deny', `The new content contains what looks like a ${label}. Read it from configuration or an environment variable instead.`, input);
      }
    }
  }
}

// 3. Shell commands that would print secrets
if (tool === 'Bash' && typeof ti.command === 'string') {
  const cmd = ti.command;
  const readsSecretFile =
    /\b(cat|type|more|less|head|tail|bat|Get-Content|gc|sed|awk|grep|rg|findstr|cp|copy|scp|curl)\b[^|;&]*(^|[\s"'\/\\])(\.env(\.[\w-]+)?|id_rsa\w*|[\w.-]*\.pem|[\w.-]*\.key|secrets[\/\\])/i.test(
      cmd,
    ) && !/\.env\.(example|sample|template)\b/i.test(cmd);
  const dumpsEnv = /(^|[;&|]\s*)(env|printenv|set|Get-ChildItem\s+env:|gci\s+env:|dir\s+env:)\s*($|[;&|>])/i.test(cmd);
  if (readsSecretFile) decide('secrets-guard', 'deny', 'This command reads a secret file. Ask a human instead.', input);
  if (dumpsEnv) decide('secrets-guard', 'deny', 'Dumping the whole environment can expose credentials. Print only the variable you need (by name, never a secret).', input);
}

pass();
