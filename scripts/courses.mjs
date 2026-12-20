// Syntax's own courses live in the official course repository. courses/official.json names one commit of it
// and every file's SHA-256; this puts exactly those files in courses/, where the app, the website, the server's
// tests and the course core's tests read them. A file is downloaded once per machine and kept in a cache, so a
// new checkout, a test run or Dev works offline after the first time. Plain Node, no packages: CI and the
// release build run it from `npm ci` before anything else is installed.
//
//   node scripts/courses.mjs             put the named files in courses/ (npm ci does this)
//   node scripts/courses.mjs --update    name the newest commit of the official repository's main branch
//   node scripts/courses.mjs --update <commit or branch>
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const COURSES = fileURLToPath(new URL('../courses/', import.meta.url))
const LIST = join(COURSES, 'official.json')
const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'syntax', 'courses')

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const read = file => (existsSync(file) ? readFileSync(file) : null)

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
      if (response.ok) return Buffer.from(await response.arrayBuffer())
      if (response.status < 500 || attempt === 3) throw new Error(`${url} answered ${response.status}.`)
    } catch (error) {
      if (attempt === 3) throw error
    }
    await new Promise(resolve => setTimeout(resolve, attempt * 1000))
  }
}

/** Puts every named file in courses/. Answers how many had to be downloaded. */
export async function getCourses() {
  const { repository, commit, files } = JSON.parse(readFileSync(LIST, 'utf8'))
  let downloaded = 0
  for (const [name, hash] of Object.entries(files)) {
    const here = join(COURSES, name)
    if (sha256(read(here) ?? '') === hash) continue
    const kept = join(CACHE, hash)
    let bytes = read(kept)
    if (!bytes || sha256(bytes) !== hash) {
      bytes = await download(`https://raw.githubusercontent.com/${repository}/${commit}/courses/${name}`)
      if (sha256(bytes) !== hash) throw new Error(`${name} at ${commit.slice(0, 8)} is not the file courses/official.json names.`)
      mkdirSync(CACHE, { recursive: true })
      writeFileSync(kept, bytes)
      downloaded++
    }
    mkdirSync(dirname(here), { recursive: true })
    writeFileSync(here, bytes)
  }
  // A course file not on the list would be shown to learners as one of Syntax's own. Say so; never delete it.
  const listed = new Set(Object.keys(files))
  const stray = [...readdirSync(COURSES), ...(existsSync(join(COURSES, 'starters')) ? readdirSync(join(COURSES, 'starters')).map(f => `starters/${f}`) : [])]
    .filter(name => name.endsWith('.syntax') && !listed.has(name))
  if (stray.length) console.warn(`Not on courses/official.json, so not Syntax's: ${stray.join(', ')}. Move them out of courses/.`)
  return downloaded
}

async function update(ref = 'main') {
  const { repository } = JSON.parse(readFileSync(LIST, 'utf8'))
  const api = async path => JSON.parse((await download(`https://api.github.com/repos/${repository}/${path}`)).toString())
  const { sha: commit } = await api(`commits/${encodeURIComponent(ref)}`)
  const { tree, truncated } = await api(`git/trees/${commit}?recursive=1`)
  if (truncated) throw new Error('The official repository is too large to list in one answer.')
  const names = tree.filter(item => item.type === 'blob' && /^courses\/.+\.syntax$/.test(item.path)).map(item => item.path.slice('courses/'.length)).sort()
  if (!names.length) throw new Error(`${repository} has no courses/ at ${commit.slice(0, 8)}.`)
  const files = {}
  for (const name of names) files[name] = sha256(await download(`https://raw.githubusercontent.com/${repository}/${commit}/courses/${name}`))
  writeFileSync(LIST, `${JSON.stringify({ repository, commit, files }, null, 2)}\n`)
  console.log(`courses/official.json now names ${names.length} courses at ${commit.slice(0, 8)}.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv[2] === '--update') await update(process.argv[3])
    const got = await getCourses()
    if (got) console.log(`Downloaded ${got} of Syntax's courses.`)
  } catch (error) {
    console.error(`Syntax's courses could not be put in courses/: ${error.message}\nConnect to the internet, then run: npm run courses`)
    process.exit(1)
  }
}
