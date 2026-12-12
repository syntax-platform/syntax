// Fails the build when learner pages grow past their budget or can reach editor code.
// Blueprint: plan/blueprints/bundle-budget.md
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const EDITOR_DIR = 'src/site/edit/'
const MANIFEST = 'dist/.vite/manifest.json'
const budget = JSON.parse(readFileSync('scripts/bundle-budget.json', 'utf8'))

function fail(event, fields) {
  console.error(JSON.stringify({ level: 'error', event, ...fields }))
  process.exitCode = 1
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const isEditor = key => key.startsWith(EDITOR_DIR)

// Walks chunks from the entries. A dynamic import of an editor chunk is the one
// allowed door into the editor, so the walk stops there and does not count it.
function reach(withDynamic) {
  const seen = new Set()
  const visit = key => {
    if (seen.has(key)) return
    seen.add(key)
    const chunk = manifest[key]
    for (const next of chunk.imports ?? []) visit(next)
    if (withDynamic) for (const next of chunk.dynamicImports ?? []) if (!isEditor(next)) visit(next)
  }
  for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry && !isEditor(key)) visit(key)
  return seen
}

function bytes(keys) {
  const files = new Set()
  for (const key of keys) {
    files.add(manifest[key].file)
    for (const css of manifest[key].css ?? []) files.add(css)
  }
  let total = 0
  for (const file of files) total += statSync(path.join('dist', file)).size
  return total
}

const initial = reach(false)
const learner = reach(true)
const sizes = { initial: bytes(initial), learner: bytes(learner) }

for (const key of learner) {
  if (isEditor(key)) fail('budget.editor_reachable', { chunk: key, rule: 'learner pages may only reach the editor through a dynamic import' })
}

// A static import of editor code from outside the editor would merge it into a learner chunk,
// where the manifest cannot see it, so the sources are checked too.
const staticImport = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.posix.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : /\.(tsx?|css)$/.test(entry.name) ? [full] : []
  })
}
for (const file of walk('src')) {
  if (file.startsWith(EDITOR_DIR) || file.includes('/__tests__/')) continue
  for (const match of readFileSync(file, 'utf8').matchAll(staticImport)) {
    const spec = match[1] ?? match[2]
    if (!spec.startsWith('.')) continue
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec))
    if ((target + '/').startsWith(EDITOR_DIR)) fail('budget.editor_static_import', { file, import: spec })
  }
}

for (const name of ['initial', 'learner']) {
  const limit = Math.round(budget[name] * (1 + budget.margin))
  const fields = { name, bytes: sizes[name], limit }
  if (sizes[name] > limit) fail('budget.over', fields)
  else console.log(JSON.stringify({ level: 'info', event: 'budget.ok', ...fields }))
}
