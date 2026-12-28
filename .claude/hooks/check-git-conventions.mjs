#!/usr/bin/env node
// PreToolUse hook for Bash and PowerShell commands. Enforces this repo's git
// conventions (Conventional Commits in English, branch names that carry an
// issue number, the issue reference in every commit on such a branch, nothing
// that changes main) using Claude Code features only — no husky, no commitlint.
//
// It reads the text of the command, so an alias or a script can still get past
// it. When in doubt about the branch, it assumes main.
//
// Contract: the harness pipes the hook payload as JSON on stdin. We read
// tool_input.command, and on a violation print the reason + expected format to
// stderr and exit 2 (which blocks the tool call). Anything else exits 0.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Every new branch carries its issue number right after the type, e.g.
// chore/7-local-postgres.
const BRANCH_RE = /^(feat|fix|chore|refactor|test|docs)\/\d+-[a-z0-9-]+$/;
const BRANCH_ISSUE_RE = /^[a-z]+\/(\d+)-/;
const COMMIT_RE =
  /^(feat|fix|chore|refactor|test|docs|ci|build|perf)(\([a-z0-9-]+\))?: .+$/;
// For the whole message, (#N) included.
const MAX_COMMIT_LENGTH = 72;
const ISSUE_REF_RE = /\(#(\d+)\)$/;

const USE_M =
  'a single -m "<message>" form, e.g. git commit -m "feat: short summary"';

function fail(reason, expected) {
  process.stderr.write(`[git-conventions] ${reason}\n`);
  if (expected) process.stderr.write(`Expected: ${expected}\n`);
  process.exit(2);
}

function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) return resolve('');
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => (data += chunk));
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
  });
}

// Text handed to a command, not commands to check.
const HEREDOC_RE =
  /((?<!<)<<-?\s*(['"]?)(\w+)\2[^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\3(?=\s|$)/g;
const HERE_STRING_RE = /@(['"])[ \t]*\r?\n[\s\S]*?\r?\n\1@/g;

// Split a command string into its simple commands: { tokens, chained }, where
// `chained` means it only runs if the one before it succeeded (&&). The strings
// '(' and ')' mark a subshell. Quotes and escapes are honored, so a message
// like "feat: hi; there" stays one token.
function parseCommand(input, isPowerShell) {
  const escape = isPowerShell ? '`' : '\\';
  const cmd = isPowerShell
    ? input.replace(HERE_STRING_RE, '"(here-string)"')
    : input.replace(HEREDOC_RE, '$1');
  const parts = [];
  let tokens = [];
  let chained = false;
  let cur = null;
  let quote = null;

  const endToken = () => {
    if (cur !== null) tokens.push(cur);
    cur = null;
  };
  const endCommand = (nextIsChained) => {
    endToken();
    // A line break right after && does not end the chain.
    if (!tokens.length) return;
    parts.push({ tokens, chained });
    tokens = [];
    chained = nextIsChained;
  };

  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    const next = cmd[i + 1];
    if (quote) {
      if (c === quote) quote = null;
      else if (quote === '"' && c === escape && next && '"\\$`'.includes(next))
        cur += cmd[++i];
      else cur += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      cur ??= '';
    } else if (c === escape && next) {
      i += cmd.startsWith('\r\n', i + 1) ? 2 : 1;
      // An escaped line break continues the same command.
      if (cmd[i] !== '\n') cur = (cur ?? '') + cmd[i];
    } else if (c === '#' && cur === null) {
      while (i + 1 < cmd.length && cmd[i + 1] !== '\n') i++;
    } else if (c === '&' && next === '&') {
      endCommand(true);
      i++;
    } else if (c === '&' && (cmd[i - 1] === '>' || next === '>')) {
      // A redirection such as 2>&1 or &>.
      cur = (cur ?? '') + c;
    } else if (';&|\n'.includes(c)) {
      endCommand(false);
    } else if (c === '(' || c === ')') {
      endCommand(false);
      parts.push(c);
    } else if (/\s/.test(c)) {
      endToken();
    } else {
      cur = (cur ?? '') + c;
    }
  }
  endCommand(false);
  return parts;
}

function validateBranchName(name) {
  if (!name || name.startsWith('-'))
    fail('A branch name is required.', BRANCH_RE.source);
  if (!BRANCH_RE.test(name))
    fail(
      `Branch name "${name}" does not follow the convention.`,
      `${BRANCH_RE.source} (e.g. feat/3-trips, chore/7-local-postgres): start from an issue and use its number`,
    );
}

// The issue number a branch carries right after its type (7 in
// chore/7-local-postgres), or null for a branch created before numbers became
// mandatory. Those older branches can still commit without a reference.
function branchIssueNumber(branch) {
  if (!BRANCH_RE.test(branch)) return null;
  return Number(BRANCH_ISSUE_RE.exec(branch)[1]);
}

function gitOutput(cwd, ...args) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

// The branch of each folder at this point of the command: in
// `git switch main && git merge x`, the merge runs on main.
const branches = new Map();
// Folders that a switch in this command took off main.
const leftMain = new Set();

function currentBranch(cwd) {
  if (!branches.has(cwd))
    branches.set(cwd, gitOutput(cwd, 'rev-parse', '--abbrev-ref', 'HEAD'));
  return branches.get(cwd);
}

function followBranchChange(args, cwd) {
  // `git checkout <ref> -- <path>` restores files and stays on the branch.
  if (args.includes('--')) return;
  const create = args.findIndex((a) => /^-[bBcC]$/.test(a));
  let target =
    create === -1 ? args.find((a) => !/^-./.test(a)) : args[create + 1];
  if (target === '-')
    target = gitOutput(cwd, 'rev-parse', '--abbrev-ref', '@{-1}');
  if (!target) return;
  // So does `git checkout <path>`.
  const isBranch =
    create !== -1 ||
    target === 'main' ||
    gitOutput(cwd, 'rev-parse', '--verify', `refs/heads/${target}`) !== '';
  if (!isBranch) return;

  if (target === 'main') leftMain.delete(cwd);
  else if (currentBranch(cwd) === 'main') leftMain.add(cwd);
  branches.set(cwd, target);
}

// After anything but &&, the next command runs even if the switch failed, and
// then it runs on main.
function assumeSwitchFailed() {
  for (const cwd of leftMain) branches.set(cwd, 'main');
  leftMain.clear();
}

// The folder that a `cd` or a `git -C` leads to. Git Bash writes C:\ as /c/.
function changeDir(cwd, dir) {
  const path =
    process.platform === 'win32'
      ? dir.replace(/^\/([a-z])(?=\/|$)/i, '$1:/')
      : dir;
  const target = resolve(cwd, path);
  return existsSync(target) ? target : cwd;
}

// Commands that change the current branch and that Claude may not run on main.
const MAIN_PROTECTED = new Set([
  'merge',
  'reset',
  'rebase',
  'pull',
  'cherry-pick',
  'revert',
  'am',
]);

// A plain `git pull --ff-only` only brings in what is already on GitHub. With
// a remote and a branch, it could bring another branch into main.
function isPlainFastForward(args) {
  const rest = args.filter((a) => !/^(-q|--quiet|\d*>.*)$/.test(a));
  return rest.length === 1 && rest[0] === '--ff-only';
}

function checkMainProtected(sub, args, cwd) {
  if (currentBranch(cwd) !== 'main') return;
  if (sub === 'pull' && isPlainFastForward(args)) return;
  fail(
    `git ${sub} on main is not allowed for Claude: changes to main are made only by the human.`,
    sub === 'pull'
      ? 'git pull --ff-only, with no other argument'
      : `run it yourself with ! in the prompt, e.g. ! git ${sub} ...`,
  );
}

function checkCommit(args, cwd) {
  const branch = currentBranch(cwd);

  // Never commit straight onto main.
  if (branch === 'main')
    fail(
      'Direct commits on main are not allowed.',
      'create a branch first: git switch -c <type>/<issue>-<slug>, then commit there',
    );

  // Reject every message form that is not a plain -m "<message>".
  const forbidden = new Set([
    '-F',
    '--file',
    '-C',
    '--reuse-message',
    '--reedit-message',
    '-c',
    '--amend',
    '--squash',
    '--fixup',
  ]);
  for (const a of args) {
    if (
      forbidden.has(a) ||
      a.startsWith('--file=') ||
      a.startsWith('--message=') ||
      a.startsWith('--reuse-message=') ||
      a.startsWith('--fixup=') ||
      a.startsWith('--squash=')
    )
      fail('Only a plain -m message is accepted for commits.', USE_M);
  }

  const mPositions = [];
  for (let j = 0; j < args.length; j++) {
    const a = args[j];
    if (a === '-m' || a === '--message') mPositions.push(j);
    else if (/^-[a-z]*m[a-z]*$/.test(a))
      // combined or glued short flags such as -am, -ma, -mMsg
      fail('Use a standalone -m "<message>", not a combined flag.', USE_M);
  }

  if (mPositions.length === 0) fail('A commit message is required.', USE_M);
  if (mPositions.length > 1) fail('Provide exactly one -m message.', USE_M);

  const message = args[mPositions[0] + 1];
  if (message === undefined || message.startsWith('-'))
    fail('Missing message after -m.', USE_M);

  if (!COMMIT_RE.test(message))
    fail(
      `Commit message must follow Conventional Commits in English: "${message}"`,
      `${COMMIT_RE.source} (e.g. feat(trips): add trip crud (#3))`,
    );

  if (message.length > MAX_COMMIT_LENGTH)
    fail(
      `Commit message is ${message.length} characters long: the limit is ${MAX_COMMIT_LENGTH} for the whole message, (#N) included.`,
      'a shorter summary, e.g. feat(trips): add trip crud (#3)',
    );

  // A branch made for an issue references that issue in every commit.
  const issue = branchIssueNumber(branch);
  if (issue !== null) {
    const ref = ISSUE_REF_RE.exec(message);
    if (!ref || Number(ref[1]) !== issue)
      fail(
        `Branch "${branch}" is for issue #${issue}: the commit message must end with (#${issue}).`,
        `e.g. git commit -m "feat(trips): add trip crud (#${issue})"`,
      );
  }
}

function checkGit(tokens, cwd) {
  const gi = tokens.findIndex((t) => /^git(\.exe)?$/i.test(t));
  if (gi === -1) return;

  // Skip git global options, consuming the value for -C/-c.
  const rest = tokens.slice(gi + 1);
  let i = 0;
  let sub = null;
  while (i < rest.length) {
    const t = rest[i];
    if (t === '-C' || t === '-c') {
      if (t === '-C' && rest[i + 1]) cwd = changeDir(cwd, rest[i + 1]);
      i += 2;
      continue;
    }
    if (t.startsWith('-')) {
      i += 1;
      continue;
    }
    sub = t;
    i += 1;
    break;
  }
  const args = rest.slice(i);

  if (sub === 'commit') {
    checkCommit(args, cwd);
  } else if (MAIN_PROTECTED.has(sub)) {
    checkMainProtected(sub, args, cwd);
  } else if (sub === 'checkout') {
    const bi = args.findIndex((a) => a === '-b' || a === '-B');
    if (bi !== -1) validateBranchName(args[bi + 1]);
    followBranchChange(args, cwd);
  } else if (sub === 'switch') {
    const ci = args.findIndex((a) => a === '-c' || a === '-C');
    if (ci !== -1) validateBranchName(args[ci + 1]);
    followBranchChange(args, cwd);
  } else if (sub === 'branch') {
    // Only `git branch <name> [<start-point>]` (one or two arguments, no
    // flags) is treated as creating a branch; the first argument is the name.
    // Every other form (list, delete, --merged <ref>, ...) passes untouched.
    const noFlags = args.every((a) => !a.startsWith('-'));
    if (noFlags && (args.length === 1 || args.length === 2))
      validateBranchName(args[0]);
  }
}

const raw = await readStdin();
let payload;
try {
  payload = JSON.parse(raw);
} catch {
  process.exit(0);
}

const command = payload?.tool_input?.command;
if (typeof command !== 'string' || !command.trim()) process.exit(0);

// The current folder, under those that open subshells will go back to.
const folders = [payload.cwd || process.cwd()];
const CD_RE = /^(cd|pushd|sl|Set-Location)$/i;

for (const part of parseCommand(command, payload.tool_name === 'PowerShell')) {
  if (part === '(') {
    folders.push(folders.at(-1));
  } else if (part === ')') {
    if (folders.length > 1) folders.pop();
  } else {
    const { tokens, chained } = part;
    if (!chained) assumeSwitchFailed();
    if (CD_RE.test(tokens[0]) && tokens.length > 1)
      folders.push(changeDir(folders.pop(), tokens.at(-1)));
    else checkGit(tokens, folders.at(-1));
  }
}

process.exit(0);
