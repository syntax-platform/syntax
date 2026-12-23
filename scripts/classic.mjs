// Classic: Syntax as it was before the new design, beside the new one at /classic/ (docs/running/releases.md).
// Its source is not in this repository any more. It was built once from COMMIT, and that build is a file on the GitHub
// release RELEASE; every build of the site unpacks it. What it needs to live beside today's Syntax is written here,
// into its index.html and sw.js, and nothing else of it is changed.
//   node scripts/classic.mjs make <checkout of COMMIT, installed> <file.tar.gz>   once; needs the release's VITE_ variables
//   node scripts/classic.mjs place <file.tar.gz> <dist/app>                       build-all.mjs, when SYNTAX_CLASSIC names the file
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CLASSIC_BASE, HEAD_START, classicHead } from '../src/site/core/design/head.ts'

const COMMIT = '0cecb74ad01a70c673a2a7442ed11181eb757ca2'
/** The one file every release must carry, byte for byte. */
const SHA256 = '288ac181f1da9bb32bfdbd784e60c6961798888f3bab22aaadcbba1c98815a66'

const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex')

function make(checkout, file) {
  const env = { ...process.env, SYNTAX_ADDRESS: 'https://syntax1.one/', VITE_SYNTAX_CHANNEL: 'stable', VITE_RELEASE_TAG: 'v0.2.1', VITE_SYNTAX_COMMIT: COMMIT }
  for (const name of ['VITE_CLERK_PUBLISHABLE_KEY', 'VITE_SYNTAX_SERVER_URL', 'VITE_SYNTAX_CONNECT_URL']) if (!env[name]) throw new Error(`${name} is not set.`)
  const at = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim()
  if (at !== COMMIT) throw new Error(`${checkout} is at ${at}, not ${COMMIT}.`)
  const out = `${path.resolve(file)}.files`
  execFileSync('npx', ['vite', 'build', '--base', CLASSIC_BASE, '--outDir', out, '--emptyOutDir'], { cwd: checkout, env, stdio: 'inherit' })
  rmSync(path.join(out, '_redirects'), { force: true })
  execFileSync('tar', ['-czf', path.resolve(file), '-C', out, '.'], { env: { ...process.env, COPYFILE_DISABLE: '1' } })
  rmSync(out, { recursive: true })
  console.log(`${file}\nSHA256 ${sha256(file)}`)
}

/** Replaces what must be there. A miss is a broken build, never a quiet one. */
function change(file, from, to) {
  const text = readFileSync(file, 'utf8')
  if (!text.includes(from)) throw new Error(`classic: ${file} does not hold ${JSON.stringify(from)}.`)
  writeFileSync(file, text.replaceAll(from, () => to))
}

function place(file, app) {
  if (sha256(file) !== SHA256) throw new Error(`classic: ${file} is not the file scripts/classic.mjs names (SHA256 ${SHA256}).`)
  const to = path.join(app, 'classic')
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  execFileSync('tar', ['-xzf', path.resolve(file), '-C', to])
  const page = path.join(to, 'index.html')
  change(page, HEAD_START, `${HEAD_START}\n${classicHead()}`)
  change(page, 'href="favicon.svg"', `href="${CLASSIC_BASE}favicon.svg"`)
  // Each worker clears the caches that start with its own name.
  change(path.join(to, 'sw.js'), 'syntax-shell-', 'syntax-classic-')
  // Cloudflare Pages: Classic's own files as they are, and its page for every other address under it.
  const redirects = path.join(app, '_redirects')
  const others = existsSync(redirects) ? readFileSync(redirects, 'utf8') : ''
  rmSync(redirects, { force: true })
  appendFileSync(redirects, `${['assets/*', 'sw.js', 'favicon.svg'].map(name => `${CLASSIC_BASE}${name} ${CLASSIC_BASE}${name.replace('*', ':splat')} 200`).join('\n')}\n${CLASSIC_BASE}* ${CLASSIC_BASE} 200\n${others}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , what, from, to] = process.argv
  if (what === 'make') make(from, to)
  else if (what === 'place') place(from, to)
  else throw new Error('Usage: node scripts/classic.mjs make <checkout> <file> | place <file> <dist/app>')
}
