// `npm run check`: what must hold before a change is handed over, for the parts it touched. CI runs everything.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const BASE = process.env.TEST_BASE || 'origin/main'
const list = (...args) => (spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout ?? '').split('\n').filter(Boolean)
const [since = 'HEAD'] = list('merge-base', 'HEAD', BASE)
const changed = [...new Set([...list('diff', '--name-only', since), ...list('ls-files', '--others', '--exclude-standard')])]
if (!changed.length) {
  console.log(`Nothing has changed since ${BASE}.`)
  process.exit(0)
}
const touches = (...folders) => changed.some(file => folders.some(folder => file.startsWith(folder)))
const rules = touches('packages/course/', 'courses/')
const mcp = touches('packages/mcp/')

const steps = [
  rules && ['The course rules build', 'npm', ['run', '-s', 'build'], 'packages/course'],
  ['Types of the app', 'npx', ['tsc', '-b']],
  ['Tests of the app this change reaches', 'npm', ['run', '-s', 'test:changed']],
  rules && ['Tests of the course rules', 'npm', ['test'], 'packages/course'],
  mcp && ['Types of the MCP', 'npm', ['run', '-s', 'typecheck'], 'packages/mcp'],
  mcp && ['Tests of the MCP', 'npm', ['test'], 'packages/mcp'],
  (rules || mcp || touches('server/')) && ['Types of the server', 'npm', ['run', '-s', 'typecheck'], 'server'],
  (rules || mcp || touches('server/')) && ['Tests of the server', 'npm', ['test'], 'server'],
].filter(Boolean)

const failed = []
for (const [name, command, args, folder = '.'] of steps) {
  const start = Date.now()
  const { status, stdout, stderr } = spawnSync(command, args, { cwd: `${root}/${folder}`, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  console.log(`${status === 0 ? 'Holds ' : 'FAILS '} ${name} (${Math.round((Date.now() - start) / 1000)} s)`)
  if (status === 0) continue
  failed.push(name)
  console.log(`${stdout}\n${stderr}`.trim().split('\n').slice(-60).join('\n'))
}
console.log(failed.length ? `\nNot ready: ${failed.join(', ')}.` : `\nReady: ${changed.length} changed files checked against ${BASE}.`)
process.exit(failed.length ? 1 : 0)
