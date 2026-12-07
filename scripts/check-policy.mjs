#!/usr/bin/env node
// Deterministic policy check (backs the security-policy and secure-api-review skills; runs in CI).
//   1. no credentials in changed files
//   2. no PII fields or whole request/response bodies passed to log/print calls
// Usage: node scripts/check-policy.mjs [--all] [--base <ref>] [files...]
// Exit 1 when violations are found. Suppress a reviewed false positive with a trailing comment: policy-ok: <reason>
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'sdlc.config.json'), 'utf8'));
const args = process.argv.slice(2);
const git = (c) => { try { return execSync(`git ${c}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return ''; } };

let files = args.filter((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--base');
if (!files.length) {
  if (args.includes('--all')) files = git('ls-files --cached --others --exclude-standard').split('\n');
  else {
    const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : (git('symbolic-ref --short refs/remotes/origin/HEAD').trim() || 'main');
    const mergeBase = git(`merge-base HEAD ${base}`).trim();
    files = [
      ...(mergeBase ? git(`diff --name-only --diff-filter=ACMR ${mergeBase}`).split('\n') : []),
      ...git('diff --name-only --diff-filter=ACMR HEAD').split('\n'),
      ...git('ls-files --others --exclude-standard').split('\n'),
    ];
  }
}
const CODE = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.rb', '.go', '.java', '.kt', '.cs', '.php', '.rs', '.swift', '.scala', '.sh', '.ps1', '.yml', '.yaml', '.json', '.env', '.properties', '.toml', '.ini', '.tf']);
const SKIP = /(^|\/)(node_modules|dist|build|vendor|\.git)\/|\.min\.|(^|\/)(check-policy\.mjs|secrets-guard\.mjs|.*\.example(\..*)?)$/;
files = [...new Set(files.map((f) => f.trim()).filter(Boolean))].filter((f) => {
  const p = join(root, f);
  return existsSync(p) && statSync(p).isFile() && statSync(p).size < 1_000_000 && !SKIP.test(f) && (CODE.has(extname(f).toLowerCase()) || /^\.env/.test(f));
});

const SECRETS = [
  [/AKIA[0-9A-Z]{16}/, 'AWS access key id'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'GitHub token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'Anthropic API key'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'Google API key'],
  [/(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["'][^"'\s$<{]{12,}["']/i, 'hard-coded credential'],
];
const LOG_CALL = /\b(console\.(log|info|warn|error|debug)|logger\.\w+|log\.(info|warn|error|debug|trace)|logging\.\w+|print|println|printf|fmt\.Print\w*|System\.out\.print\w*|Console\.Write\w*|_logger\.\w+|Log\.\w+|puts|echo|Write-(Host|Output|Verbose))\s*\(?/;
const PII = /\b(e-?mail|phone(_?number)?|ssn|social_?security|date_?of_?birth|dob|passport|national_?id|credit_?card|card_?number|cvv|iban|password|first_?name|last_?name|full_?name|home_?address|street_?address|ip_?address)\b/i;
const WHOLE_BODY = /\b(req(uest)?\.(body|headers)|res(ponse)?\.(body|data)|request\.json\(\)|response\.json\(\)|request\.get_json\(\))/;

const findings = [];
for (const f of files) {
  const lines = readFileSync(join(root, f), 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/policy-ok:/.test(line)) return;
    for (const [re, label] of SECRETS) if (re.test(line)) findings.push([f, i + 1, 'secret', `looks like a ${label}`]);
    if (LOG_CALL.test(line)) {
      const m = line.match(PII);
      if (m) findings.push([f, i + 1, 'pii-in-log', `PII field "${m[0]}" passed to a log/print call`]);
      if (WHOLE_BODY.test(line)) findings.push([f, i + 1, 'pii-in-log', 'whole request/response body passed to a log/print call']);
    }
  });
}

console.log(`check-policy: scanned ${files.length} file(s)`);
if (!findings.length) {
  console.log('check-policy: PASS (0 violations)');
  process.exit(0);
}
for (const [f, l, kind, msg] of findings) console.log(`  ${f}:${l}  [${kind}] ${msg}`);
console.log(`check-policy: FAIL (${findings.length} violation(s)). Fix them, or mark a reviewed false positive with "policy-ok: <reason>".`);
process.exit(1);
