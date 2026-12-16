#!/usr/bin/env node
// Publishes the app's JavaScript to the installed APKs (EAS Update):
//   npm run publish:update -- "what changed"
//
// `eas update` ignores the `env` of eas.json and can pick up the local .env,
// which would point the family's phones at the developer's PC. So the bundle
// is built here with the APK's own variables, and checked before it goes out.
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROFILE = 'apk'
const OUTPUT = 'dist'

function fail(reason) {
  console.error(`[publish-update] ${reason}`)
  process.exit(1)
}

function run(args, env) {
  const result = spawnSync(process.execPath, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) fail('Stopped: nothing was published.')
}

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const message = args
  .filter((arg) => arg !== '--dry-run')
  .join(' ')
  .trim()
if (!message && !dryRun)
  fail('Say what changed: npm run publish:update -- "what changed"')

// npm's own script runs without a shell, so the message needs no escaping.
const npmCli = process.env.npm_execpath
if (!npmCli) fail('Run it with npm: npm run publish:update -- "what changed"')

const { channel, env = {} } = JSON.parse(
  readFileSync(join(ROOT, 'eas.json'), 'utf8'),
).build[PROFILE]
const apiUrl = env.EXPO_PUBLIC_API_BASE_URL
if (!channel) fail(`eas.json has no channel in the "${PROFILE}" profile.`)
if (!apiUrl?.startsWith('https://'))
  fail(`eas.json has no https API address in the "${PROFILE}" profile.`)

const expoCli = createRequire(import.meta.url).resolve('expo/bin/cli')
run(
  [
    expoCli,
    'export',
    '--platform',
    'android',
    '--clear',
    '--output-dir',
    OUTPUT,
  ],
  env,
)

const bundles = readdirSync(join(ROOT, OUTPUT, '_expo'), {
  recursive: true,
  withFileTypes: true,
}).filter((entry) => /\.(hbc|js)$/.test(entry.name))
const hasApiUrl = bundles.some((entry) =>
  readFileSync(join(entry.parentPath, entry.name)).includes(apiUrl),
)
if (!hasApiUrl)
  fail(`The bundle does not call ${apiUrl}. Nothing was published.`)
console.log(`[publish-update] The bundle calls ${apiUrl}.`)

if (dryRun) process.exit(0)

run([
  npmCli,
  ...['exec', '--yes', '--', 'eas-cli', 'update'],
  ...['--channel', channel, '--platform', 'android'],
  ...['--environment', 'preview', '--message', message],
  ...['--skip-bundler', '--input-dir', OUTPUT],
])
