// Tests for the git-conventions PreToolUse hook. Each case pipes a hook
// payload to the script on stdin, the way the harness does, and checks the
// exit code: 0 lets the Bash call through, 2 blocks it.
//
// Run with: node --test ".claude/hooks/*.test.mjs"
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(
  new URL('./check-git-conventions.mjs', import.meta.url),
);

const PASS = 0;
const BLOCK = 2;

function runHook(command, cwd) {
  return spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }),
    encoding: 'utf8',
  });
}

// A throwaway repo with HEAD on `branch` and one commit, so that
// `git rev-parse --abbrev-ref HEAD` (used by the hook) resolves the name.
function makeRepo(branch) {
  const dir = mkdtempSync(join(tmpdir(), 'git-hook-test-'));
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q', '-b', branch);
  git(
    '-c',
    'user.name=test',
    '-c',
    'user.email=test@example.com',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'init',
  );
  return dir;
}

// HEAD on a branch created before issue numbers became mandatory.
let repo;
// HEAD on a branch made for issue #3.
let issueRepo;

before(() => {
  repo = makeRepo('feat/x');
  issueRepo = makeRepo('feat/3-trips');
});

after(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(issueRepo, { recursive: true, force: true });
});

function expectPass(command, cwd = repo) {
  const r = runHook(command, cwd);
  assert.equal(r.status, PASS, `expected pass, got stderr:\n${r.stderr}`);
}

function expectBlock(command, reason, cwd = repo) {
  const r = runHook(command, cwd);
  assert.equal(r.status, BLOCK, `expected block for: ${command}`);
  assert.match(r.stderr, reason);
}

describe('git branch', () => {
  test('git branch --merged main passes (query, not creation)', () => {
    expectPass('git branch --merged main');
  });

  test('git branch -a passes', () => {
    expectPass('git branch -a');
  });

  test('git branch feat/3-trips passes (valid name)', () => {
    expectPass('git branch feat/3-trips');
  });

  test('git branch feat/add-login is blocked (no issue number)', () => {
    expectBlock('git branch feat/add-login', /Branch name "feat\/add-login"/);
  });

  test('git branch main is blocked (invalid name)', () => {
    expectBlock('git branch main', /Branch name "main"/);
  });

  test('git branch feat/3-trips main passes (valid name + start point)', () => {
    expectPass('git branch feat/3-trips main');
  });

  test('git branch Nome_Ruim main is blocked (invalid name + start point)', () => {
    expectBlock('git branch Nome_Ruim main', /Branch name "Nome_Ruim"/);
  });
});

describe('git switch', () => {
  test('git switch -c Bad_Name is blocked', () => {
    expectBlock('git switch -c Bad_Name', /Branch name "Bad_Name"/);
  });

  test('git switch -c chore/7-local-postgres passes (issue number)', () => {
    expectPass('git switch -c chore/7-local-postgres');
  });

  test('git switch -c chore/local-postgres is blocked (no issue number)', () => {
    expectBlock(
      'git switch -c chore/local-postgres',
      /Branch name "chore\/local-postgres"/,
    );
  });
});

describe('git checkout', () => {
  test('git checkout -b fix/otp-expiry is blocked (no issue number)', () => {
    expectBlock(
      'git checkout -b fix/otp-expiry',
      /Branch name "fix\/otp-expiry"/,
    );
  });
});

describe('git commit (on feat/x, created before issue numbers)', () => {
  test('an invalid message is blocked', () => {
    expectBlock('git commit -m "added stuff"', /Conventional Commits/);
  });

  test('a valid message without an issue reference passes', () => {
    expectPass('git commit -m "feat(auth): add email otp login"');
  });
});

describe('git commit (on feat/3-trips, a branch for issue #3)', () => {
  test('a message ending with (#3) passes', () => {
    expectPass('git commit -m "feat(trips): add trip crud (#3)"', issueRepo);
  });

  test('a message without (#3) is blocked', () => {
    expectBlock(
      'git commit -m "feat(trips): add trip crud"',
      /must end with \(#3\)/,
      issueRepo,
    );
  });

  test('a message ending with another issue, (#4), is blocked', () => {
    expectBlock(
      'git commit -m "feat(trips): add trip crud (#4)"',
      /must end with \(#3\)/,
      issueRepo,
    );
  });

  test('a 72-character message, (#3) included, passes', () => {
    const message = `feat(trips): ${'a'.repeat(54)} (#3)`;
    assert.equal(message.length, 72);
    expectPass(`git commit -m "${message}"`, issueRepo);
  });

  test('a 73-character message, (#3) included, is blocked', () => {
    const message = `feat(trips): ${'a'.repeat(55)} (#3)`;
    assert.equal(message.length, 73);
    expectBlock(`git commit -m "${message}"`, /the limit is 72/, issueRepo);
  });
});
