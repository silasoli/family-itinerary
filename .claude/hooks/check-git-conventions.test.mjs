// Tests for the git-conventions PreToolUse hook. Each case pipes a hook
// payload to the script on stdin, the way the harness does, and checks the
// exit code: 0 lets the Bash call through, 2 blocks it.
//
// Run with: npm run test:hooks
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

  test('git branch feat/x passes (valid name)', () => {
    expectPass('git branch feat/x');
  });

  test('git branch main is blocked (invalid name)', () => {
    expectBlock('git branch main', /Branch name "main"/);
  });

  test('git branch feat/x main passes (valid name + start point)', () => {
    expectPass('git branch feat/x main');
  });

  test('git branch Nome_Ruim main is blocked (invalid name + start point)', () => {
    expectBlock('git branch Nome_Ruim main', /Branch name "Nome_Ruim"/);
  });
});

describe('git switch', () => {
  test('git switch -c Bad_Name is blocked', () => {
    expectBlock('git switch -c Bad_Name', /Branch name "Bad_Name"/);
  });

  test('git switch -c feat/3-trips passes (issue number after the type)', () => {
    expectPass('git switch -c feat/3-trips');
  });
});

describe('git commit (on a feat/ branch without an issue number)', () => {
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

  test('a 72-character summary, (#3) included, passes', () => {
    const summary = `${'a'.repeat(67)} (#3)`;
    expectPass(`git commit -m "feat(trips): ${summary}"`, issueRepo);
  });

  test('a 73-character summary, (#3) included, is blocked', () => {
    const summary = `${'a'.repeat(68)} (#3)`;
    expectBlock(
      `git commit -m "feat(trips): ${summary}"`,
      /Conventional Commits/,
      issueRepo,
    );
  });
});
