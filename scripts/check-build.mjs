// Run after every build (npm run build): proves what must never reach a visitor is not in the built app.
// - The dev account and its token address (core/auth/devAccount.tsx, scripts/dev-server.mjs): Dev only.
// - Sema while its switch is off (src/site/semaSwitch.tsx).
// It reads every built script and fails, naming the file, if one holds a marker. Plan: plan/blueprints/simpler-core.md.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const APP = path.resolve(process.argv[2] ?? 'dist/app')
const MARKERS = [
  { text: '/__syntax-dev/session-token', what: 'the dev account' },
  { text: 'dev@localhost', what: 'the dev account' },
]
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
console.log(`check-build: ${files.length} built files, none holds the dev account${semaOn ? '' : ' or Sema'}.`)
