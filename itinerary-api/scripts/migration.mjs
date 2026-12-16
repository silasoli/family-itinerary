#!/usr/bin/env node
// Generates or creates a TypeORM migration in src/database/migrations, so the
// path never has to be typed:
//
//   npm run migration generate CreateTrips   # entities vs. the DATABASE_URL schema
//   npm run migration create SeedTripTypes   # an empty migration to fill in
//
// The name must be PascalCase and reaches the TypeORM CLI as one argument of an
// argument list, never through a shell, so it can neither run a command nor
// point outside the migrations folder.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIGRATIONS_DIR = 'src/database/migrations';
const DATA_SOURCE = 'src/database/data-source.ts';
const NAME_RE = /^[A-Z][A-Za-z0-9]*$/;
const USAGE =
  'Usage: npm run migration <generate|create> <Name>, e.g. npm run migration generate CreateTrips';

// `generate` compares the entities with the database, so it needs the
// DataSource; `create` writes an empty migration and needs neither.
const COMMANDS = {
  generate: (path) => ['migration:generate', '-d', DATA_SOURCE, path],
  create: (path) => ['migration:create', path],
};

// Turns `<command> <Name>` into the TypeORM CLI arguments, or throws with the
// reason and the usage line.
export function typeormArgs([command, name, ...extra]) {
  const build = Object.hasOwn(COMMANDS, command ?? '')
    ? COMMANDS[command]
    : null;
  if (!build) throw new Error(`Unknown command "${command ?? ''}". ${USAGE}`);
  if (!name) throw new Error(`A migration name is required. ${USAGE}`);
  if (!NAME_RE.test(name))
    throw new Error(
      `Invalid migration name "${name}": use PascalCase letters and digits only. ${USAGE}`,
    );
  if (extra.length)
    throw new Error(`Unexpected arguments: ${extra.join(' ')}. ${USAGE}`);
  return build(`${MIGRATIONS_DIR}/${name}`);
}

function main(argv) {
  let args;
  try {
    args = typeormArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 1;
  }

  // The same CLI the `typeorm` npm script runs, started with node directly:
  // no shell, and no npm.cmd to spawn on Windows.
  const cli = createRequire(import.meta.url).resolve(
    'typeorm/cli-ts-node-commonjs.js',
  );
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error.message);
    return 1;
  }
  return result.status ?? 1;
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href)
  process.exit(main(process.argv.slice(2)));
