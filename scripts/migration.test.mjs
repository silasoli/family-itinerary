// Tests for the migration helper. typeormArgs() is pure, so the cases check the
// arguments it would hand to the TypeORM CLI without running it; the last
// group runs the script itself to check what a bad call prints and returns.
//
// Run with: npm run test:scripts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { typeormArgs } from './migration.mjs';

const SCRIPT = fileURLToPath(new URL('./migration.mjs', import.meta.url));

describe('typeormArgs', () => {
  test('generate passes the DataSource and the path in the migrations folder', () => {
    assert.deepEqual(typeormArgs(['generate', 'CreateTrips']), [
      'migration:generate',
      '-d',
      'src/database/data-source.ts',
      'src/database/migrations/CreateTrips',
    ]);
  });

  test('create passes only the path in the migrations folder', () => {
    assert.deepEqual(typeormArgs(['create', 'SeedTripTypes']), [
      'migration:create',
      'src/database/migrations/SeedTripTypes',
    ]);
  });

  test('a name with digits passes', () => {
    assert.deepEqual(typeormArgs(['create', 'AddV2Index']), [
      'migration:create',
      'src/database/migrations/AddV2Index',
    ]);
  });

  test('no command is rejected', () => {
    assert.throws(() => typeormArgs([]), /Unknown command ""/);
  });

  test('an unknown command is rejected', () => {
    assert.throws(
      () => typeormArgs(['run', 'CreateTrips']),
      /Unknown command "run"/,
    );
  });

  test('an inherited property name is not a command', () => {
    assert.throws(
      () => typeormArgs(['toString', 'CreateTrips']),
      /Unknown command/,
    );
  });

  test('a missing name is rejected', () => {
    assert.throws(
      () => typeormArgs(['generate']),
      /A migration name is required/,
    );
  });

  for (const name of [
    'createTrips',
    'Create-Trips',
    'Create Trips',
    '../CreateTrips',
    'Trips/Evil',
    'Trips;rm',
    '$(whoami)',
    'Trips&&calc',
  ])
    test(`the name ${JSON.stringify(name)} is rejected`, () => {
      assert.throws(
        () => typeormArgs(['generate', name]),
        /Invalid migration name/,
      );
    });

  test('extra arguments are rejected', () => {
    assert.throws(
      () => typeormArgs(['generate', 'CreateTrips', '--dryrun']),
      /Unexpected arguments: --dryrun/,
    );
  });
});

describe('the script', () => {
  test('a bad call prints the reason and the usage, and exits 1', () => {
    const r = spawnSync(process.execPath, [SCRIPT, 'generate'], {
      encoding: 'utf8',
    });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /A migration name is required/);
    assert.match(r.stderr, /Usage: npm run migration/);
  });
});
