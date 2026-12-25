// Runs only the tests a change can reach. Extra arguments are passed on to Vitest.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const BASE = process.env.TEST_BASE || 'origin/main'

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

// Vitest's import graph finds the tests a change reaches through imports. A test that reads files from disk (styles,
// source, course files, documents) can be reached without one, so those run after every change. Only what every test
// stands on (packages, settings, setup files) runs them all.
const EVERYTHING = /^(package-lock\.json|tsconfig\.json|(vite|vitest)\.config\.ts|src\/site\/__tests__\/setup-[^/]*)$/
const base = changed.filter(file => EVERYTHING.test(file))
if (base.length) vitest(['run'], `${base[0]} reaches every test, so every test runs`)
const tests = git('ls-files', '*.test.ts', '*.test.tsx') ?? []
const readsDisk = file => existsSync(file) && /readFileSync|readdirSync|readFile\(|import\.meta\.glob|\?raw|execFileSync|spawnSync/.test(readFileSync(file, 'utf8'))
const reach = [...new Set([...changed.filter(existsSync), ...tests.filter(file => /^(src|scripts|address)/.test(file) && readsDisk(file))])]
vitest(['related', ...reach, '--run', '--passWithNoTests'], `${changed.length} changed files: the tests that import them, and those that read files`)
