// Python with numpy, pandas and matplotlib is 31 MB, so it is not in the repository: python-full/files.json names every
// file and its SHA-256, and this puts exactly those beside it. Each is downloaded once per machine and kept in a cache.
// Plain Node, no packages: `npm ci` at the root, the build of this package and the server's image run it.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = fileURLToPath(new URL('../python-full/', import.meta.url))
const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'syntax', 'python-full')
const TRIES = 3
const { files } = JSON.parse(readFileSync(join(HERE, 'files.json'), 'utf8'))

const isIt = (file, sha256) => existsSync(file) && createHash('sha256').update(readFileSync(file)).digest('hex') === sha256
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

const missing = Object.entries(files).filter(([name, { sha256 }]) => !isIt(join(HERE, name), sha256))
await Promise.all(missing.map(async ([name, { from, sha256 }]) => {
  const kept = join(CACHE, sha256)
  if (!isIt(kept, sha256)) {
    mkdirSync(CACHE, { recursive: true })
    put(kept, await download(from))
    if (!isIt(kept, sha256)) throw new Error(`${name} is not the file python-full/files.json names.`)
  }
  put(join(HERE, name), readFileSync(kept))
}))
if (missing.length) console.log(`Python's libraries: ${missing.length} files put in packages/course/python-full.`)
