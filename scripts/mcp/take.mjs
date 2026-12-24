// Takes a release of the MCP from its own repository, syntax-platform/syntax-mcp, into the course server.
//   node scripts/mcp/take.mjs <stable|beta> <version>        such as: beta v1.3.0-beta.1
// The file is kept in the repository, so a build of the server needs no key and always gets the same MCP.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [channel, tag] = process.argv.slice(2)
if (!['stable', 'beta'].includes(channel) || !/^v\d+\.\d+\.\d+(-[\w.]+)?$/.test(tag ?? '')) throw new Error('Say which MCP and which version: take.mjs stable v1.2.0')
// Beta may run a Stable version, just after one is made. Stable never runs a Beta.
if (channel === 'stable' && tag.includes('-')) throw new Error(`${tag} is a Beta, so Stable cannot take it.`)

const server = fileURLToPath(new URL('../../server', import.meta.url))
const run = (command, ...args) => execFileSync(command, args, { cwd: server, stdio: 'inherit' })
run('gh', 'release', 'download', tag, '--repo', 'syntax-platform/syntax-mcp', '--pattern', 'syntax-mcp.tgz', '--output', path.join('mcp', `${channel}.tgz`), '--clobber')
run('npm', 'install', '--no-audit', '--no-fund', `mcp-${channel}@file:mcp/${channel}.tgz`)
console.log(`${channel[0].toUpperCase()}${channel.slice(1)} now runs MCP ${tag}. Run the server's tests, then open a pull request.`)
