// Run after every build (npm run build): proves what must never reach a visitor is not in the built app.
// - Dev's own account and home (core/auth/devAccount.tsx, core/dev/devHomeScript.ts): in a Dev build only. The channel
//   the build was given decides, by the same rule the build used (holdsDevHome in scripts/dev-home.mjs).
//   `--public` checks as if for Beta or the public site, whatever the channel.
// - The way `npm run dev` gives out tokens for it (scripts/dev-server.mjs): never in any build.
// - Sema while its switch is off (src/site/semaSwitch.tsx).
// It reads every built script and fails, naming the file, if one holds a marker. Plan: plan/blueprints/simpler-core.md.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { holdsDevHome } from './dev-home.mjs'

// The whole site: the app, and the website, which runs the same Dev home script.
const APP = path.resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) ?? 'dist')
const MARKERS = [
  { text: '/__syntax-dev/session-token', what: "the dev server's token address" },
]
const withDevHome = !process.argv.includes('--public') && holdsDevHome(process.env)
if (!withDevHome) MARKERS.push(
  { text: 'dev@localhost', what: 'the dev account' },
  { text: 'syntaxDevHome={', what: "Dev's home" },
  { text: 'window.syntaxDevHome = ', what: "Dev's home" },
  { text: 'dev-made-', what: 'Create pretend courses' },
)
const semaOn = /export const SEMA_ON: boolean = true/.test(readFileSync('src/site/semaSwitch.tsx', 'utf8'))
if (!semaOn) MARKERS.push({ text: 'data-sema-renderer', what: 'Sema, whose switch is off' })

const scripts = dir => readdirSync(dir).flatMap(name => {
  const file = path.join(dir, name)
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
console.log(`check-build: ${files.length} built files, ${withDevHome ? "with Dev's own account and data (a Dev build: not for Beta or the public site)" : 'none holds the dev account'}${semaOn ? '' : ', and none holds Sema'}.`)
