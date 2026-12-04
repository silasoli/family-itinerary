// Tests for the Stop hook. Each case builds a throwaway project whose
// typecheck, lint:check and test:unit npm scripts pass or fail on demand, then
// runs the hook against it through CLAUDE_PROJECT_DIR.
//
// Run with: npm run test:hooks
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./stop-checks.mjs', import.meta.url));

const projects = [];

afterEach(() => {
  while (projects.length)
    rmSync(projects.pop(), { recursive: true, force: true });
});

// `failing` lists the scripts that should fail; each one prints a marker
// naming itself so the test can find its output in the report.
function makeProject(failing = []) {
  const dir = mkdtempSync(join(tmpdir(), 'stop-hook-project-'));
  projects.push(dir);

  writeFileSync(join(dir, 'ok.js'), "console.log('all good');\n");
  writeFileSync(
    join(dir, 'fail.js'),
    'console.error(`${process.argv[2]}-FAILURE-MARKER`);\nprocess.exit(1);\n',
  );

  const script = (name) =>
    failing.includes(name) ? `node fail.js ${name}` : 'node ok.js';
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({
      name: 'stop-hook-fixture',
      private: true,
      scripts: {
        typecheck: script('typecheck'),
        'lint:check': script('lint:check'),
        'test:unit': script('test:unit'),
      },
    }),
  );
  return dir;
}

function runHook(project) {
  return spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ hook_event_name: 'Stop', cwd: project }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
    encoding: 'utf8',
  });
}

describe('stop-checks hook', () => {
  test('lets the turn end when typecheck, lint and unit tests pass', () => {
    const r = runHook(makeProject());

    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stderr, '');
  });

  test('blocks with exit 2 and the failing output on stderr', () => {
    const r = runHook(makeProject(['typecheck']));

    assert.equal(r.status, 2);
    assert.match(r.stderr, /1 of 3 checks failed/);
    assert.match(r.stderr, /--- npm run typecheck \(exit 1\) ---/);
    assert.match(r.stderr, /typecheck-FAILURE-MARKER/);
    assert.doesNotMatch(r.stderr, /npm run lint:check/);
  });

  test('reports every failing check, not just the first', () => {
    const r = runHook(makeProject(['lint:check', 'test:unit']));

    assert.equal(r.status, 2);
    assert.match(r.stderr, /2 of 3 checks failed/);
    assert.match(r.stderr, /lint:check-FAILURE-MARKER/);
    assert.match(r.stderr, /test:unit-FAILURE-MARKER/);
  });
});
