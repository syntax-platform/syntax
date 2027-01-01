// The simulations a lesson can hold are PhET's, 3 MB each, so they are not in the repository. Each has one file of ours
// (packages/course/src/lesson-types/core/simulation/<subject>/<name>.ts) that names its version and its SHA-256. This
// puts exactly those in public/simulations, with one script of ours added at the end, which sets a simulation the way a
// lesson asks. Each is downloaded once per machine and kept in a cache. Setup and the build run it.
//   node scripts/simulations.mjs                           puts every file in place
//   node scripts/simulations.mjs look bending-light 1.2.3  the version and the SHA-256 to write in its file
// PhET published each version before 29 March 2026 under CC BY 4.0 and each one after it under CC BY-NC 4.0. Only the
// first may be used whatever Syntax becomes, so a file under anything else is refused.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const OURS = fileURLToPath(new URL('../packages/course/src/lesson-types/core/simulation/', import.meta.url))
const HERE = fileURLToPath(new URL('../public/simulations/', import.meta.url))
const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'syntax', 'simulations')
const TRIES = 3

/** One piece of our TypeScript as a script. */
async function bundled(contents, minify) {
  const { outputFiles } = await build({ stdin: { contents, resolveDir: OURS, loader: 'ts' }, bundle: true, write: false, format: 'esm', minify, charset: 'utf8', target: 'es2022' })
  return outputFiles[0].text
}
const from = (name, version) => `https://phet.colorado.edu/sims/html/${name}/${version}/${name}_en.html`
const hashOf = bytes => createHash('sha256').update(bytes).digest('hex')
const isIt = (file, sha256) => existsSync(file) && hashOf(readFileSync(file)) === sha256
const isFree = bytes => /licensed under Creative Commons Attribution 4\.0/.test(bytes.subarray(0, 4000).toString('utf8'))
/** Whole or not at all, also when two copies of the repository do this at once. */
const put = (file, bytes) => {
  const half = `${file}.${process.pid}`
  writeFileSync(half, bytes)
  renameSync(half, file)
}

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
      if (response.ok) return Buffer.from(await response.arrayBuffer())
      throw new Error(`${url} answered ${response.status}.`)
    } catch (error) {
      if (attempt === TRIES) throw error
    }
    await new Promise(resolve => setTimeout(resolve, attempt * 1000))
  }
}

const [, , command, name, version] = process.argv
if (command === 'look') {
  if (!name || !version) throw new Error('Say which one and its version: node scripts/simulations.mjs look bending-light 1.2.3')
  const bytes = await download(from(name, version))
  if (!isFree(bytes)) throw new Error(`${name} ${version} is not under CC BY 4.0. Take a version from before 29 March 2026.`)
  console.log(`file: { version: '${version}', sha256: '${hashOf(bytes)}' },`)
  process.exit()
}

const list = await bundled(`export { MATHS_SIMULATIONS as maths } from './maths/index'; export { SCIENCE_SIMULATIONS as science } from './science/index'`, false)
const subjects = await import(`data:text/javascript;base64,${Buffer.from(list).toString('base64')}`)
const wanted = new Map(Object.entries(subjects).flatMap(([subject, all]) => Object.entries(all).map(([name, { file }]) => [`${name}-${file.version}.html`, { subject, name, url: from(name, file.version), sha256: file.sha256 }])))

mkdirSync(HERE, { recursive: true })
mkdirSync(CACHE, { recursive: true })
for (const old of readdirSync(HERE)) if (!wanted.has(old)) rmSync(join(HERE, old))
const left = [...wanted]
/** A few at a time: they are somebody else's servers. */
const AT_ONCE = 4
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let next = left.shift(); next; next = left.shift()) {
    const [file, { subject, name, url, sha256 }] = next
    const kept = join(CACHE, sha256)
    if (!isIt(kept, sha256)) {
      put(kept, await download(url))
      if (!isIt(kept, sha256)) throw new Error(`${file} is not the file that ${subject}/${name}.ts names.`)
    }
    const theirs = readFileSync(kept)
    if (!isFree(theirs)) throw new Error(`${file} is not under CC BY 4.0.`)
    const ours = await bundled(`import * as file from './${subject}/${name}'; import { arrangeWhenReady } from './inside'; arrangeWhenReady(Object.values(file)[0])`, true)
    const whole = Buffer.concat([theirs, Buffer.from(`\n<!-- Added by Syntax: sets the simulation the way a lesson asks. -->\n<script type="module">${ours.replaceAll('</script', '<\\/script')}</script>\n`)])
    const at = join(HERE, file)
    if (!existsSync(at) || !readFileSync(at).equals(whole)) put(at, whole)
  }
}))
