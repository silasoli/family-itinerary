// Tests for the git-conventions PreToolUse hook. Each case pipes a hook
// payload to the script on stdin, the way the harness does, and checks the
// exit code: 0 lets the Bash or PowerShell call through, 2 blocks it.
//
// Run with: node --test ".claude/hooks/*.test.mjs"
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(
  new URL('./check-git-conventions.mjs', import.meta.url),
);

const PASS = 0;
const BLOCK = 2;

function runHook(command, cwd, tool = 'Bash') {
  return spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_name: tool, tool_input: { command }, cwd }),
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
// HEAD on main, with a feat/x branch and a file, notes.txt.
let mainRepo;

before(() => {
  repo = makeRepo('feat/x');
  issueRepo = makeRepo('feat/3-trips');
  mainRepo = makeRepo('main');
  execFileSync('git', ['branch', 'feat/x'], { cwd: mainRepo });
  writeFileSync(join(mainRepo, 'notes.txt'), '');
});

after(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(issueRepo, { recursive: true, force: true });
  rmSync(mainRepo, { recursive: true, force: true });
});

function expectPass(command, cwd = repo, tool = 'Bash') {
  const r = runHook(command, cwd, tool);
  assert.equal(r.status, PASS, `expected pass, got stderr:\n${r.stderr}`);
}

function expectBlock(command, reason, cwd = repo, tool = 'Bash') {
  const r = runHook(command, cwd, tool);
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

const COMMIT = 'git commit -m "feat: add trip crud"';
const COMMIT_ON_MAIN = /Direct commits on main are not allowed/;
const ON_MAIN = /on main is not allowed for Claude/;

describe('with main checked out', () => {
  test('git commit is blocked', () => {
    expectBlock(COMMIT, COMMIT_ON_MAIN, mainRepo);
  });

  for (const command of [
    'git merge feat/x',
    'git reset --hard HEAD~1',
    'git rebase feat/x',
    'git cherry-pick feat/x',
    'git revert HEAD',
    'git am change.patch',
    'git pull',
    'git pull --rebase',
    'git pull --ff-only origin feat/x',
  ])
    test(`${command} is blocked`, () => {
      expectBlock(command, ON_MAIN, mainRepo);
    });

  for (const command of [
    'git pull --ff-only',
    'git pull --ff-only 2>&1 | tail -3',
    'git status',
    'git fetch origin',
    'git log --oneline -3; git diff',
    'git switch -c feat/3-trips',
  ])
    test(`${command} passes`, () => {
      expectPass(command, mainRepo);
    });

  test('the same commands pass on another branch', () => {
    expectPass('git merge main');
    expectPass('git pull');
    expectPass('git reset --soft HEAD~1');
  });
});

describe('more than one command in a call', () => {
  for (const separator of [';', '; ', '\n', '\r\n', '&&', ' && ', ' || ', '|'])
    test(`the command after ${JSON.stringify(separator)} is checked`, () => {
      expectBlock(`git status${separator}${COMMIT}`, COMMIT_ON_MAIN, mainRepo);
      expectBlock(`git status${separator}git commit -m "bad"`, /Conventional/);
    });

  test('a command in a subshell is checked', () => {
    expectBlock('(git merge feat/x)', ON_MAIN, mainRepo);
  });

  test('an apostrophe in a comment does not hide the next line', () => {
    expectBlock("# don't stop\ngit merge feat/x", ON_MAIN, mainRepo);
  });

  test('operators inside the message do not split it', () => {
    expectPass('git commit -m "feat: a; b && c (d) | e # f"');
  });

  test('an escaped line break continues the command', () => {
    expectPass('git commit \\\n  -m "feat: add trip crud"');
  });

  test('the text of a heredoc is not a command', () => {
    expectPass("cat > a.md <<'EOF'\ngit merge feat/x\nEOF", mainRepo);
    expectBlock(
      "cat > a.md <<'EOF'\ntext\nEOF\ngit merge feat/x",
      ON_MAIN,
      mainRepo,
    );
  });
});

describe('a command that changes the branch first', () => {
  for (const command of [
    'git switch main && git merge feat/x',
    'git checkout main; git merge feat/x',
    'git switch main\ngit merge feat/x',
  ])
    test(`${JSON.stringify(command)} is blocked from another branch`, () => {
      expectBlock(command, ON_MAIN);
    });

  test('git switch - back to main is followed', () => {
    const git = (...args) =>
      execFileSync('git', args, { cwd: mainRepo, stdio: 'ignore' });
    git('switch', 'feat/x');
    try {
      expectBlock('git switch - && git merge feat/x', ON_MAIN, mainRepo);
    } finally {
      git('switch', 'main');
    }
  });

  test('a commit on the branch just created passes', () => {
    expectPass(
      'git switch -c feat/3-trips 2>&1 && git add . && git commit -m "feat: add trip crud (#3)"',
      mainRepo,
    );
  });

  test('a commit on the branch just created needs its issue', () => {
    expectBlock(
      `git switch -c feat/3-trips && ${COMMIT}`,
      /must end with \(#3\)/,
      mainRepo,
    );
  });

  test('without &&, the switch may have failed: still main', () => {
    expectBlock(`git switch feat/x; ${COMMIT}`, COMMIT_ON_MAIN, mainRepo);
  });

  test('git checkout <file> stays on main', () => {
    expectBlock(
      `git checkout notes.txt && ${COMMIT}`,
      COMMIT_ON_MAIN,
      mainRepo,
    );
    expectBlock(
      `git checkout feat/x -- notes.txt && ${COMMIT}`,
      COMMIT_ON_MAIN,
      mainRepo,
    );
  });
});

describe('a command that runs in another folder', () => {
  const slashes = (path) => path.replaceAll('\\', '/');

  test('git -C to a folder on main is blocked', () => {
    expectBlock(`git -C "${slashes(mainRepo)}" merge feat/x`, ON_MAIN);
  });

  test('cd to a folder on main is blocked', () => {
    expectBlock(`cd "${slashes(mainRepo)}" && git merge feat/x`, ON_MAIN);
  });

  test(
    'cd with a Git Bash path is blocked',
    { skip: process.platform !== 'win32' },
    () => {
      const path = slashes(mainRepo).replace(
        /^(\w):/,
        (_, d) => `/${d.toLowerCase()}`,
      );
      expectBlock(`cd "${path}" && git merge feat/x`, ON_MAIN);
    },
  );

  test('cd to a folder on another branch passes', () => {
    expectPass(`cd "${slashes(repo)}" && ${COMMIT}`, mainRepo);
  });

  test('a cd in a subshell ends with it', () => {
    expectBlock(
      `(cd "${slashes(repo)}" && git status); git merge feat/x`,
      ON_MAIN,
      mainRepo,
    );
  });
});

describe('PowerShell', () => {
  test('the conventions are the same', () => {
    expectBlock(COMMIT, COMMIT_ON_MAIN, mainRepo, 'PowerShell');
    expectBlock('git commit -m "bad"', /Conventional/, repo, 'PowerShell');
    expectPass(COMMIT, repo, 'PowerShell');
  });

  test('a command after ; is checked', () => {
    expectBlock(
      'git status; if ($?) { git merge feat/x }',
      ON_MAIN,
      mainRepo,
      'PowerShell',
    );
  });

  test('the escape character is ` and not \\', () => {
    expectBlock(
      'Write-Output "a`"b" C:\\dev\\; git merge feat/x',
      ON_MAIN,
      mainRepo,
      'PowerShell',
    );
    expectPass(
      'git commit `\r\n  -m "feat: add trip crud"',
      repo,
      'PowerShell',
    );
  });

  test('the text of a here-string is not a command', () => {
    expectBlock(
      "@'\nit's text\n'@ | Set-Content a.md; git merge feat/x",
      ON_MAIN,
      mainRepo,
      'PowerShell',
    );
    expectPass(
      "@'\ngit merge feat/x\n'@ | Set-Content a.md",
      mainRepo,
      'PowerShell',
    );
  });

  test('Set-Location to a folder on main is followed', () => {
    expectBlock(
      `Set-Location "${mainRepo}"; git merge feat/x`,
      ON_MAIN,
      repo,
      'PowerShell',
    );
  });
});
