// Gives Stable's website the MCP that Beta's has now: packs packages/mcp, with its course rules and card, into
// server/mcp/stable.tgz, and names the next Beta. To go back, revert the commit.
//   node scripts/mcp/stable.mjs [next version, such as 2.0.0-beta]
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeAlone } from './alone.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const run = (cwd, ...args) => execFileSync('npm', args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] })
const about = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')

const own = path.join(root, 'packages/mcp/package.json')
const version = about(own).version.replace(/-.*/, '')
const [major, minor] = version.split('.').map(Number)
const next = process.argv[2] ?? `${major}.${minor + 1}.0-beta`
if (!/^\d+\.\d+\.\d+-beta$/.test(next)) throw new Error(`${next} is not a Beta's version, such as 2.0.0-beta.`)

const alone = mkdtempSync(path.join(tmpdir(), 'syntax-mcp-'))
try {
  run(root, 'run', 'build:mcp-app')
  writeAlone(alone)
  write(path.join(alone, 'package.json'), { ...about(path.join(alone, 'package.json')), version })
  run(alone, 'install', '--no-audit', '--no-fund')
  run(alone, 'run', 'release')
  copyFileSync(path.join(alone, 'release/syntax-mcp.tgz'), path.join(root, 'server/mcp/stable.tgz'))
  run(path.join(root, 'server'), 'install', '--no-audit', '--no-fund', 'mcp-stable@file:mcp/stable.tgz')
  write(own, { ...about(own), version: next })
} finally {
  rmSync(alone, { recursive: true, force: true })
}
console.log(`Stable's MCP is now ${version}, and Beta's is ${next}. Run the server's tests and scripts/mcp/prove.mjs, then open a pull request.`)
