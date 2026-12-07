#!/usr/bin/env node
// Table-driven tests for the hooks: feed a tool call on stdin, assert the decision.   Usage: node scripts/test-hooks.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Run against a throwaway copy so the test lock and approval records don't touch the real repo.
const sandbox = mkdtempSync(join(tmpdir(), 'sdlc-hooks-'));
cpSync(join(root, '.claude', 'hooks'), join(sandbox, '.claude', 'hooks'), { recursive: true });
cpSync(join(root, 'sdlc.config.json'), join(sandbox, 'sdlc.config.json'));
cpSync(join(root, 'mcp', 'catalog.json'), join(sandbox, 'mcp', 'catalog.json'));
const P = (rel) => join(sandbox, rel);
const git = (...a) => spawnSync('git', a, { cwd: sandbox, encoding: 'utf8' });
git('init', '-q', '-b', 'feature/x');
git('config', 'user.email', 'dev@example.com');
git('config', 'user.name', 'Dev');

function run(hook, input, env = {}) {
  const r = spawnSync(process.execPath, [P(`.claude/hooks/${hook}.mjs`)], {
    input: JSON.stringify(input), encoding: 'utf8', cwd: sandbox,
    env: { ...process.env, CLAUDE_PROJECT_DIR: sandbox, SDLC_UNLOCK_PROTECTED: '', RELEASE_TICKET: '', ...env },
  });
  let decision = 'pass';
  try { decision = JSON.parse(r.stdout).hookSpecificOutput.permissionDecision; } catch { if (r.status === 2) decision = 'block'; }
  return decision;
}
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
const mcp = (server, tool, tool_input) => ({ tool_name: `mcp__${server}__${tool}`, tool_input });
const write = (file_path, content = 'x') => ({ tool_name: 'Write', tool_input: { file_path: P(file_path), content } });

const cases = [
  ['protect-paths', write('.claude/hooks/x.mjs'), 'deny'],
  ['protect-paths', write('.github/workflows/ci.yml'), 'deny'],
  ['protect-paths', write('src/app.js'), 'pass'],
  ['protect-paths', write('.github/workflows/ci.yml'), 'pass', { SDLC_UNLOCK_PROTECTED: '1' }],
  ['secrets-guard', { tool_name: 'Read', tool_input: { file_path: P('.env') } }, 'deny'],
  ['secrets-guard', { tool_name: 'Read', tool_input: { file_path: P('.env.example') } }, 'pass'],
  ['secrets-guard', write('src/a.js', 'const k = "AKIA' + 'ABCDEFGHIJKLMNOP";'), 'deny'],
  ['secrets-guard', write('src/a.js', 'const k = process.env.API_KEY;'), 'pass'],
  ['secrets-guard', bash('cat .env'), 'deny'],
  ['secrets-guard', bash('printenv'), 'deny'],
  ['secrets-guard', bash('git status'), 'pass'],
  ['git-guard', bash('git push origin main'), 'deny'],
  ['git-guard', bash('git add . && git push --force origin feature/x'), 'deny'],
  ['git-guard', bash('git push -u origin feature/x'), 'pass'],
  ['git-guard', bash('git commit --no-verify -m x'), 'deny'],
  ['git-guard', bash('gh pr merge 12 --squash'), 'deny'],
  ['git-guard', bash('gh pr review 12 --approve'), 'deny'],
  ['git-guard', bash('gh pr create --fill'), 'pass'],
  ['release-gate', bash('npm test'), 'pass'],
  ['release-gate', bash('git commit -m "release notes"'), 'pass'],
  ['release-gate', bash('git commit -m "Deploy gate for production"'), 'pass'],
  ['release-gate', bash("git commit -F - <<'EOF'\nAdd production deploy gate\nEOF"), 'pass'],
  ['release-gate', bash('./deploy.sh dev'), 'allow'],
  ['release-gate', bash('./deploy.sh staging'), 'ask'],
  ['release-gate', bash('./deploy.sh production'), 'deny'],
  ['release-gate', bash('./deploy.sh production'), 'deny', { RELEASE_TICKET: 'CHG-1' }],
  ['release-gate', { tool_name: 'mcp__deployer__release', tool_input: { environment: 'production' } }, 'deny'],
  ['release-gate', { tool_name: 'mcp__deployer__release', tool_input: { environment: 'staging' } }, 'ask'],
  // mcp-guard: separation of duties through connectors
  ['mcp-guard', mcp('github', 'merge_pull_request', { owner: 'o', repo: 'r', pullNumber: 1 }), 'deny'],
  ['mcp-guard', mcp('github', 'pull_request_review_write', { method: 'submit_pending', event: 'APPROVE' }), 'deny'],
  ['mcp-guard', mcp('github', 'pull_request_review_write', { method: 'create', event: 'COMMENT', body: 'nit' }), 'ask'],
  ['mcp-guard', mcp('github', 'create_or_update_file', { path: 'a.js', branch: 'main', content: 'x' }), 'deny'],
  ['mcp-guard', mcp('github', 'push_files', { branch: 'feature/x', files: [] }), 'ask'],
  ['mcp-guard', mcp('github', 'create_or_update_file', { path: 'a.js', content: 'x' }), 'ask'],
  ['mcp-guard', mcp('github', 'pull_request_read', { method: 'get', pullNumber: 1 }), 'pass'],
  ['mcp-guard', mcp('github', 'list_pull_requests', {}), 'pass'],
  ['mcp-guard', mcp('github', 'get_pull_request_merge_status', {}), 'pass'],
  ['mcp-guard', mcp('github', 'create_pull_request', { head: 'feature/x', base: 'main' }), 'ask'],
  ['mcp-guard', mcp('github', 'update_branch_protection', {}), 'deny'],
  ['mcp-guard', mcp('azure-devops', 'repo_update_pull_request', { status: 'Completed' }), 'deny'],
  ['mcp-guard', mcp('azure-devops', 'repo_update_pull_request', { autoComplete: true }), 'deny'],
  ['mcp-guard', mcp('azure-devops', 'repo_vote_pull_request', { vote: 10 }), 'deny'],
  ['mcp-guard', mcp('azure-devops', 'wit_get_work_item', { id: 1 }), 'pass'],
  ['mcp-guard', mcp('azure-devops', 'wit_add_work_item_comment', { id: 1, comment: 'x' }), 'ask'],
  ['mcp-guard', mcp('azure-devops', 'pipelines_run_pipeline', { id: 1 }), 'ask'],
  ['mcp-guard', mcp('atlassian', 'getJiraIssue', { issueIdOrKey: 'ABC-1' }), 'pass'],
  ['mcp-guard', mcp('atlassian', 'createJiraIssue', { summary: 'x' }), 'ask'],
  ['mcp-guard', mcp('atlassian', 'transitionJiraIssue', {}), 'ask'],
  ['mcp-guard', mcp('plugin_slack_slack', 'slack_send_message', { text: 'hi' }), 'ask'],
  ['mcp-guard', mcp('plugin_slack_slack', 'slack_read_channel', {}), 'pass'],
  ['mcp-guard', mcp('sentry', 'find_issues', {}), 'pass'],
  ['mcp-guard', mcp('sentry', 'update_issue', { status: 'resolved' }), 'ask'],
  ['mcp-guard', mcp('playwright', 'browser_file_upload', {}), 'pass'],
  ['mcp-guard', mcp('context7', 'resolve-library-id', {}), 'pass'],
  ['mcp-guard', mcp('ccd_turn', 'update_plan', {}), 'pass'],
];

let failed = 0;
const check = (hook, input, expect, env) => {
  const got = run(hook, input, env);
  const ok = got === expect;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${hook.padEnd(14)} ${JSON.stringify(input.tool_input).slice(0, 70).padEnd(72)} expect ${expect}, got ${got}`);
};
for (const [hook, input, expect, env] of cases) check(hook, input, expect, env);

// Test lock
mkdirSync(P('.claude/state'), { recursive: true });
writeFileSync(P('.claude/state/test-lock.json'), JSON.stringify({ bug: 'demo', files: [] }));
check('test-lock', write('src/foo.test.js'), 'deny');
check('test-lock', write('src/foo.js'), 'pass');
check('test-lock', bash('sed -i s/a/b/ tests/foo_test.py'), 'deny');
rmSync(P('.claude/state/test-lock.json'));
check('test-lock', write('src/foo.test.js'), 'pass');

// Release approval committed by someone else -> ask; committed by the session user -> deny
mkdirSync(P('release/approvals'), { recursive: true });
writeFileSync(P('release/approvals/CHG-7.md'), '# Release approval: CHG-7\nAuthorized by: @rm\n');
git('add', '.');
git('-c', 'user.email=rm@example.com', 'commit', '-q', '-m', 'approve CHG-7');
check('release-gate', bash('./deploy.sh production'), 'ask', { RELEASE_TICKET: 'CHG-7' });
writeFileSync(P('release/approvals/CHG-8.md'), '# Release approval: CHG-8\nAuthorized by: @me\n');
git('add', '.');
git('commit', '-q', '-m', 'self-approve CHG-8');
check('release-gate', bash('./deploy.sh production'), 'deny', { RELEASE_TICKET: 'CHG-8' });

rmSync(sandbox, { recursive: true, force: true });
console.log(`\n${failed ? 'FAIL' : 'PASS'}: ${failed} failing case(s)`);
process.exit(failed ? 1 : 0);
