// PreToolUse (mcp__.*): separation of duties and write confirmation for MCP connectors.
// git-guard.mjs only sees shell commands; this applies the same rules to GitHub / Azure DevOps / Jira / Slack… tools.
//   deny: merge or auto-complete PRs, approve reviews, write to protected branches, change branch protection/policies
//   ask:  any other write (create, update, delete, comment, transition, send, run…)
//   pass: reads; servers not in mcp/catalog.json; connectors marked "guard": "off" (Playwright, Context7)
// Deploy/release tools are additionally checked by release-gate.mjs.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readInput, decide, pass, projectDir } from './lib.mjs';

const input = readInput();
const m = String(input.tool_name || '').match(/^mcp__(.+?)__(.+)$/);
if (!m) pass();
const [, server, tool] = m;
const ti = input.tool_input || {};
const body = JSON.stringify(ti);

// Only connectors from mcp/catalog.json are guarded here (matched by server name, so plugin-provided servers such as
// "plugin_slack_slack" count too). Other MCP servers (IDE/app built-ins, your own deploy servers) fall under normal
// permissions and release-gate.mjs. Connectors marked "guard": "off" (local/read-only) pass untouched.
let entry;
try {
  const connectors = JSON.parse(readFileSync(join(projectDir, 'mcp', 'catalog.json'), 'utf8')).connectors || {};
  entry = Object.entries(connectors).find(([name]) => server === name || server.toLowerCase().includes(name.toLowerCase()));
} catch { /* no catalog: guard nothing */ }
if (!entry || entry[1].guard === 'off') pass();

// Tokenize tool names in any style: merge_pull_request, createJiraIssue, repo-update-pull-request.
const words = tool
  .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .filter(Boolean);
const has = (...w) => w.some((x) => words.includes(x));
const READ = ['get', 'list', 'search', 'read', 'view', 'fetch', 'find', 'query', 'lookup', 'describe', 'show', 'whoami', 'download', 'analyze', 'explain', 'status'];
const WRITE = ['create', 'update', 'delete', 'remove', 'add', 'edit', 'transition', 'assign', 'unassign', 'close', 'reopen', 'post',
  'send', 'schedule', 'reply', 'write', 'move', 'unlink', 'resolve', 'archive', 'publish', 'upload', 'generate', 'trigger', 'run', 'rerun',
  'cancel', 'dispatch', 'fork', 'react', 'invite', 'manage', 'mark', 'submit', 'transfer', 'merge', 'approve', 'vote', 'complete'];
// Words that are nouns in names like pull_request_read or label_list: verbs only in first position.
const FIRST_ONLY = ['request', 'set', 'push', 'comment', 'label', 'link', 'lock', 'unlock', 'commit', 'put'];
// A name that starts with a read verb is a read (get_pull_request_merge_status), whatever nouns follow.
const verb = READ.includes(words[0]) ? undefined : words.find((w, i) => WRITE.includes(w) || (i === 0 && FIRST_ONLY.includes(w)));
const isRead = !verb && words.some((w) => READ.includes(w));
const PROTECTED_BRANCH = /^(refs\/heads\/)?(main|master|trunk|production|release\/.+)$/i;
const branchArgs = ['branch', 'ref', 'branchName', 'branch_name', 'targetBranch', 'target_branch', 'base']
  .map((k) => ti[k])
  .filter((v) => typeof v === 'string');

// ---- deny: separation of duties
const isPr = has('pull', 'pr', 'pullrequest', 'pullrequests', 'merge');
if (has('merge') && isPr && !READ.includes(words[0])) {
  decide('mcp-guard', 'deny', `${tool}: the agent never merges pull requests. A human merges after code-owner approval.`, input);
}
if (isPr && has('update', 'complete', 'set') && (/"status"\s*:\s*"?completed/i.test(body) || /"auto_?complete[^"]*"\s*:\s*(true|"[^"]+")/i.test(body) || /"completionOptions"/i.test(body))) {
  decide('mcp-guard', 'deny', `${tool}: completing or auto-completing a pull request is a human decision.`, input);
}
if ((has('review', 'reviews', 'vote', 'approve') || /review|vote/i.test(tool)) && /("event"\s*:\s*"APPROVE"|"vote"\s*:\s*"?(10|5|approved?)"?|"(state|decision)"\s*:\s*"approved?")/i.test(body)) {
  decide('mcp-guard', 'deny', `${tool}: the agent never approves pull requests. A human code owner approves.`, input);
}
if (has('approve')) decide('mcp-guard', 'deny', `${tool}: approvals are human decisions.`, input);
if (has('protection', 'ruleset', 'rulesets', 'policy', 'policies') && !has('get', 'list', 'read', 'search')) {
  decide('mcp-guard', 'deny', `${tool}: changing branch protection, rulesets or branch policies is not allowed for the agent.`, input);
}
const writesFiles = has('file', 'files', 'push', 'commit', 'commits', 'contents') && has('create', 'update', 'delete', 'push', 'write', 'put', 'commit');
if (writesFiles && branchArgs.some((b) => PROTECTED_BRANCH.test(b))) {
  decide('mcp-guard', 'deny', `${tool}: writing to protected branch "${branchArgs.find((b) => PROTECTED_BRANCH.test(b))}" is not allowed. Use a feature branch and a PR.`, input);
}
if (writesFiles && !branchArgs.length) {
  decide('mcp-guard', 'ask', `${tool}: no branch given, so this may write to the default branch. Confirm the target branch is a feature branch.`, input);
}

// ---- reads pass; writes ask
if (isRead || !verb) pass();
decide('mcp-guard', 'ask', `${server} › ${tool} changes data (${verb}). Check the exact content before allowing it.`, input);
