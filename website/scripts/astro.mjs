// Runs Astro with a Node it accepts. Astro names the oldest Node it works with, which can be newer than the one a
// computer runs by default. This uses the Node already running when it is new enough (as in CI), or else the first
// new enough one installed beside it. It changes nothing on the computer.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const astro = fileURLToPath(new URL('../../node_modules/astro/', import.meta.url))
const { engines, bin } = JSON.parse(readFileSync(join(astro, 'package.json'), 'utf8'))
const oldest = engines.node.match(/\d+(\.\d+)*/)[0]

const newEnough = version => version.replace(/^v/, '').localeCompare(oldest, undefined, { numeric: true }) >= 0
const versionOf = node => spawnSync(node, ['--version'], { encoding: 'utf8' }).stdout?.trim() ?? ''

const places = [...(process.env.PATH ?? '').split(delimiter), '/opt/homebrew/opt/node/bin', '/usr/local/bin']
const node = newEnough(process.version)
  ? process.execPath
  : places.map(place => join(place, 'node')).find(file => existsSync(file) && newEnough(versionOf(file)))

if (!node) {
  console.error(`The website needs Node ${oldest} or newer, and this computer has ${process.version}. Install a newer Node beside it, then run this again.`)
  process.exit(1)
}
if (node !== process.execPath) console.log(`Building the website with ${node} (${versionOf(node)}).`)
const run = spawnSync(node, [join(astro, bin.astro ?? bin), ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, PATH: `${dirname(node)}${delimiter}${process.env.PATH}` },
})
process.exit(run.status ?? 1)
