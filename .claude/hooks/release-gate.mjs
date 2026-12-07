// PreToolUse (Bash | mcp__.*): the production approval gate. "The agent acts up to the production gate and does not pass it."
//   dev        -> allow
//   staging    -> ask (the session user confirms)
//   production -> deny, unless a release authorization exists:
//                 env RELEASE_TICKET matches gates.releaseApproval.ticketPattern AND
//                 release/approvals/<ticket>.md exists, is committed, and names an approver who is not the session user.
//                 Even then -> ask, so a human confirms in-session.
// Regulated orgs: deploy this hook through managed settings with allowManagedHooksOnly (see managed-settings/).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { readInput, loadConfig, projectDir, decide, pass } from './lib.mjs';

const input = readInput();
const cfg = loadConfig();
const tool = input.tool_name || '';
const ti = input.tool_input || {};

const isMcpRelease = /^mcp__.+__(deploy|release|rollback|promote|publish)[\w-]*$/i.test(tool);
const cmd = tool === 'Bash' ? String(ti.command || '') : '';
const DEPLOY_WORDS = /\b(deploy|rollout|helm\s+(upgrade|install)|kubectl\s+(apply|rollout|set\s+image)|terraform\s+apply|pulumi\s+up|serverless\s+deploy|sls\s+deploy|cdk\s+deploy|vercel\s+(--prod|deploy)|netlify\s+deploy|fly\s+deploy|gh\s+workflow\s+run|gh\s+release\s+create|npm\s+publish|docker\s+push|az\s+webapp\s+deploy|gcloud\s+(app|run)\s+deploy|eb\s+deploy)\b/i;
// Ignore heredoc bodies and quoted strings (commit messages, echo text) when deciding whether this is a deploy.
const commandOnly = cmd
  .replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\s*\1\b/g, ' ')
  .replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, ' ');
const isShellDeploy = cmd && DEPLOY_WORDS.test(commandOnly);
if (!isMcpRelease && !isShellDeploy) pass();

const haystack = (isMcpRelease ? JSON.stringify(ti) + ' ' + tool : cmd).toLowerCase();
let env = 'unknown';
if (/\b(prod|production|live|prd)\b/.test(haystack)) env = 'production';
else if (/\b(staging|stage|stg|preprod|uat)\b/.test(haystack)) env = 'staging';
else if (/\b(dev|development|sandbox|local|test|preview)\b/.test(haystack)) env = 'dev';

const policy = cfg.gates?.environments || { dev: 'allow', staging: 'ask', production: 'deny-without-approval' };

if (env === 'dev' && policy.dev === 'allow') decide('release-gate', 'allow', 'Deploy to dev is allowed.', input);
if (env === 'staging' || env === 'dev') decide('release-gate', 'ask', `Deploy to ${env}: confirm before it runs.`, input);
if (env === 'unknown') {
  decide('release-gate', 'ask', 'This looks like a deploy/release but the target environment is unclear. Treat it as production unless you are sure.', input);
}

// Production
const ra = cfg.gates?.releaseApproval || {};
const ticket = process.env[ra.envVar || 'RELEASE_TICKET'] || '';
const pattern = new RegExp(ra.ticketPattern || '^(CHG|REL)-[0-9]+$');
const how = `Production needs a release manager's authorization: set ${ra.envVar || 'RELEASE_TICKET'} to the change ticket and commit ` +
  `${ra.approvalsDir || 'release/approvals'}/<ticket>.md signed by the release manager. Prepare a release request with /release instead.`;

if (!ticket || !pattern.test(ticket)) decide('release-gate', 'deny', `No valid release ticket. ${how}`, input);

const approvalPath = join(projectDir, ra.approvalsDir || 'release/approvals', `${ticket}.md`);
if (!existsSync(approvalPath)) decide('release-gate', 'deny', `No approval record for ${ticket}. ${how}`, input);

const approval = readFileSync(approvalPath, 'utf8');
const approver = (approval.match(/^Authorized by:\s*(@?[\w.-]+)/im) || [])[1];
if (!approver) decide('release-gate', 'deny', `Approval record for ${ticket} has no "Authorized by:" line. ${how}`, input);

// The approval must be committed (not just written in the working tree) and must not be self-approval.
let committedBy = '';
try {
  committedBy = execSync(`git log -1 --format=%ae -- "${approvalPath}"`, { cwd: projectDir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  const dirty = execSync(`git status --porcelain -- "${approvalPath}"`, { cwd: projectDir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  if (!committedBy || dirty) decide('release-gate', 'deny', `Approval record for ${ticket} is not committed. ${how}`, input);
} catch {
  decide('release-gate', 'deny', `Could not verify the approval record for ${ticket} in git. ${how}`, input);
}
let sessionUser = '';
try { sessionUser = execSync('git config user.email', { cwd: projectDir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* ignore */ }
if (sessionUser && committedBy && sessionUser.toLowerCase() === committedBy.toLowerCase()) {
  decide('release-gate', 'deny', `The approval for ${ticket} was committed by the current session user (${sessionUser}). The release manager must authorize it.`, input);
}

decide('release-gate', 'ask', `Production release ${ticket} authorized by ${approver}. Confirm to proceed.`, input);
