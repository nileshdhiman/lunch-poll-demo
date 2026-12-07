// PreToolUse (Bash): separation of duties for git/GitHub.
// Agent work reaches protected branches only as PRs, and the agent never approves or merges its own work.
import { execSync } from 'node:child_process';
import { readInput, decide, pass, projectDir } from './lib.mjs';

const input = readInput();
if (input.tool_name !== 'Bash') pass();
const cmd = String(input.tool_input?.command || '');
const PROTECTED = /^(main|master|trunk|release\/.*|production)$/;

function currentBranch() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', { cwd: projectDir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

// Split chained commands so "git add . && git push" is checked part by part.
for (const part of cmd.split(/&&|\|\||;|\n/).map((s) => s.trim())) {
  if (/^git\s+push\b/.test(part)) {
    if (/\s(--force|-f|--force-with-lease)\b/.test(part) || /\s\+\S+/.test(part)) {
      decide('git-guard', 'deny', 'Force-push is not allowed for the agent. Push a new commit instead.', input);
    }
    if (/--no-verify/.test(part)) decide('git-guard', 'deny', 'Skipping git hooks (--no-verify) is not allowed.', input);
    const args = part.split(/\s+/).slice(2).filter((a) => !a.startsWith('-'));
    const refspec = args[1] || '';
    const target = refspec.includes(':') ? refspec.split(':')[1] : refspec || currentBranch();
    if (PROTECTED.test(target.replace(/^refs\/heads\//, ''))) {
      decide('git-guard', 'deny', `Pushing to protected branch "${target}" is not allowed. Push a feature branch and open a PR.`, input);
    }
  }
  if (/^git\s+commit\b/.test(part) && /--no-verify|\s-n\b/.test(part)) {
    decide('git-guard', 'deny', 'Skipping commit hooks (--no-verify) is not allowed.', input);
  }
  if (/^gh\s+pr\s+review\b/.test(part) && /--approve|-a\b/.test(part)) {
    decide('git-guard', 'deny', 'The agent never approves pull requests. A human code owner approves.', input);
  }
  if (/^gh\s+pr\s+merge\b/.test(part)) {
    decide('git-guard', 'deny', 'The agent never merges pull requests. A human merges after code-owner approval.', input);
  }
  if (/^gh\s+api\b/.test(part) && /(\/merge\b|\/reviews\b.*APPROVE|branches\/[^/]+\/protection)/i.test(part)) {
    decide('git-guard', 'deny', 'Merging, approving or changing branch protection through the API is not allowed for the agent.', input);
  }
  if (/^git\s+(reset\s+--hard|clean\s+-[a-z]*f)/.test(part)) {
    decide('git-guard', 'ask', 'This discards local work. Confirm it is intended.', input);
  }
}
pass();
