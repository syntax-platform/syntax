// Runs only the tests a change can reach through its imports, or every test when it cannot tell.
// Blueprint: plan/blueprints/test-speed.md. Extra arguments are passed on to Vitest.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const BASE = process.env.TEST_BASE || 'origin/next'

function git(...args) {
  const result = spawnSync('git', args, { encoding: 'utf8' })
  if (result.status !== 0) return null
  return result.stdout.split('\n').map(line => line.trim()).filter(Boolean)
}

function vitest(args, why) {
  console.log(`test:changed: ${why}`)
  const result = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', ...args, ...process.argv.slice(2)], { stdio: 'inherit' })
  process.exit(result.status ?? 1)
}

const lists = [
  git('diff', '--name-only', `${BASE}...HEAD`),
  git('diff', '--name-only', '--cached'),
  git('diff', '--name-only'),
  git('ls-files', '--others', '--exclude-standard'),
]
if (lists.includes(null)) vitest(['run'], `could not compare with ${BASE}, so every test runs`)
const changed = [...new Set(lists.flat())]
if (!changed.length) {
  console.log(`test:changed: nothing has changed since ${BASE}`)
  process.exit(0)
}

// A test reaches site source only by importing it, so Vitest's import graph finds every test it affects. Anything else
// (settings, styles read from disk, course files, stored snapshots, setup files, a deleted file) can reach a test some
// other way, so it runs every test.
const reachedByImport = file => /^src\/.*\.(ts|tsx|js|jsx|mjs)$/.test(file) && !/\/__tests__\/setup-[^/]*$/.test(file) && existsSync(file)
const other = changed.filter(file => !reachedByImport(file))
if (other.length) vitest(['run'], `${other[0]}${other.length > 1 ? ` and ${other.length - 1} more` : ''} can reach a test without an import, so every test runs`)
vitest(['related', ...changed, '--run'], `${changed.length} changed source files, so only the tests that import them run`)
