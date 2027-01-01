// Run after every build (npm run build): proves what must never reach a visitor is not in the built app.
// - Dev's own account and home (core/auth/devAccount.tsx, core/dev/devHomeScript.ts): in a Dev build only. The channel
//   the build was given decides, by the same rule the build used (holdsDevHome in scripts/dev-home.mjs).
//   `--public` checks as if for Beta or the public site, whatever the channel.
// - The way `npm run dev` gives out tokens for it (scripts/dev-server.mjs): never in any build.
// - A regular expression that looks behind itself: Safari before 16.4 stops there.
// - Sema while its switch is off (src/site/semaSwitch.tsx).
// It reads every built script and fails, naming the file, if one holds a marker.
// It also fails when what every visitor downloads before the first page shows grows past FIRST_LOAD_KB.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { holdsDevHome } from './dev-home.mjs'

// The whole site: the app, and the website, which runs the same Dev home script.
const APP = path.resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'dist')
const MARKERS = [
  { text: '/__syntax-dev/session-token', what: "the dev server's token address" },
  ...['(?<=', '(?<!'].map(text => ({ text, what: 'a pattern that looks behind, which Safari before 16.4 cannot read' })),
]
const withDevHome = !process.argv.includes('--public') && holdsDevHome(process.env)
if (!withDevHome) MARKERS.push(
  { text: 'dev@localhost', what: 'the dev account' },
  { text: 'syntaxDevHome={', what: "Dev's home" },
  { text: 'window.syntaxDevHome = ', what: "Dev's home" },
  { text: 'dev-made-', what: 'Create pretend courses' },
  { text: 'syntaxDevSetup', what: "what a checkout's Dev shows" },
  { text: 'syntax-dev-page', what: 'the Dev page' },
)
const semaOn = /export const SEMA_ON: boolean = true/.test(readFileSync('src/site/semaSwitch.tsx', 'utf8'))
if (!semaOn) MARKERS.push({ text: 'data-sema-renderer', what: 'Sema, whose switch is off' })

const scripts = dir => readdirSync(dir).flatMap(name => {
  const file = path.join(dir, name)
  // PhET's own files run shut in a frame, and hold nothing of Syntax.
  if (name === 'simulations') return []
  return statSync(file).isDirectory() ? scripts(file) : /\.(js|mjs|html)$/.test(name) ? [file] : []
})

const files = scripts(APP)
if (files.length === 0) {
  console.error(`check-build: no built files in ${APP}. Run the build first.`)
  process.exit(1)
}
const found = files.flatMap(file => {
  const text = readFileSync(file, 'utf8')
  return MARKERS.filter(marker => text.includes(marker.text)).map(marker => `${path.relative(APP, file)} holds ${marker.what} ("${marker.text}")`)
})
if (found.length > 0) {
  console.error(`check-build: the build holds what it must not:\n  ${found.join('\n  ')}`)
  process.exit(1)
}

// Compressed KB (1000 bytes) of the app's own scripts and styles before the first page. When one is passed, load the
// new part when it is needed (lazyPage.ts). Raise a number only on purpose.
const FIRST_LOAD_KB = { js: 450, css: 60 }
const page = path.join(APP, 'app/index.html')
let firstLoad = ''
if (existsSync(page)) {
  const names = new Set([...readFileSync(page, 'utf8').matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.(?:js|css))"/g)].map(match => match[1]))
  const kb = { js: 0, css: 0 }
  for (const name of names) kb[name.endsWith('.css') ? 'css' : 'js'] += gzipSync(readFileSync(path.join(APP, 'app', name))).length / 1000
  const over = Object.keys(kb).filter(kind => kb[kind] > FIRST_LOAD_KB[kind])
  if (kb.js === 0 || over.length > 0) {
    console.error(kb.js === 0 ? `check-build: found no scripts in ${page}.` : `check-build: the first download is too big:\n  ${over.map(kind => `${kind} is ${kb[kind].toFixed(1)} KB compressed, and the limit is ${FIRST_LOAD_KB[kind]} KB`).join('\n  ')}`)
    process.exit(1)
  }
  firstLoad = ` First download: ${kb.js.toFixed(0)} KB of scripts and ${kb.css.toFixed(0)} KB of styles, compressed.`
}
console.log(`check-build: ${files.length} built files, ${withDevHome ? "with Dev's own account and data (a Dev build: not for Beta or the public site)" : 'none holds the dev account'}${semaOn ? '' : ', and none holds Sema'}.${firstLoad}`)
