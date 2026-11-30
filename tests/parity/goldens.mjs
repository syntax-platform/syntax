// Tier 1 parity: run the original pure modules and a candidate copy over the same inputs and
// require identical results, case by case.
//
//   node tests/parity/goldens.mjs --a ../syntax-baseline --b ../syntax-baseline
//   node tests/parity/goldens.mjs --a ../syntax-baseline --b . --b-layout moved
//
// Each side is evaluated in its own Node process, so module state (seeded generators, caches)
// starts fresh and nondeterminism shows up as a difference. Inputs are built from the course
// data of side A. Module paths come from sources.json.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { SUITES, buildCorpus, canon } from './golden-suites.mjs'

const repo = path.resolve(import.meta.dirname, '../..')
const sources = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'sources.json'), 'utf8'))
const { values: args } = parseArgs({
  options: {
    a: { type: 'string' },
    b: { type: 'string' },
    'b-layout': { type: 'string', default: 'original' },
    out: { type: 'string', default: path.join(repo, '.parity') },
    evaluate: { type: 'string' },
    data: { type: 'string' },
    layout: { type: 'string', default: 'original' },
    result: { type: 'string' },
  },
})
const log = (event, data = {}) => console.log(JSON.stringify({ event, ...data }))

async function load(root, entries) {
  const contents = Object.entries(entries)
    .map(([name, rel]) => `export * as ${name} from ${JSON.stringify(`./${rel.replaceAll('\\', '/')}`)}`)
    .join('\n')
  const result = await build({
    stdin: { contents, resolveDir: root, loader: 'ts', sourcefile: 'parity-goldens-entry.ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'silent',
    loader: { '.css': 'empty' },
  })
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)
}

const LAYOUTS = ['original', 'moved']

// Resolves where each module is loaded from and says so, so a moved check can never quietly
// test the original files instead. In the moved layout, a module that has not moved yet comes
// from the original checkout (originalRoot): the candidate repository no longer contains it.
function modulePaths(root, layout, originalRoot) {
  if (!LAYOUTS.includes(layout)) throw new Error(`Unknown layout "${layout}". Use one of: ${LAYOUTS.join(', ')}.`)
  const out = {}
  for (const [name, entry] of Object.entries(sources.modules)) {
    const moved = layout === 'moved' && Boolean(entry.moved)
    const rel = moved ? entry.moved : entry.original
    const from = layout === 'moved' && !moved ? originalRoot : root
    if (!fs.existsSync(path.join(from, rel))) throw new Error(`Module "${name}" is missing at ${path.join(from, rel)}.`)
    log('parity.goldens.module', { root: from, layout, module: name, path: rel, moved })
    out[name] = { root: from, rel }
  }
  if (layout === 'moved' && !Object.values(sources.modules).some(entry => entry.moved)) {
    throw new Error('--b-layout moved was given, but no module in sources.json has a "moved" path yet.')
  }
  return out
}

// Child mode: evaluate every suite on one side and write the results as JSON.
async function evaluate() {
  const root = path.resolve(args.evaluate)
  const data = await load(path.resolve(args.data), sources.data)
  // Bundle per root: moved modules from the candidate, the rest from the original.
  const byRoot = new Map()
  for (const [name, { root: from, rel }] of Object.entries(modulePaths(root, args.layout, path.resolve(args.data)))) {
    if (!byRoot.has(from)) byRoot.set(from, {})
    byRoot.get(from)[name] = rel
  }
  const mods = {}
  for (const [from, entries] of byRoot) Object.assign(mods, await load(from, entries))
  const corpus = buildCorpus(Object.fromEntries(Object.keys(sources.data).map(k => [k, data[k][k]])))
  const results = {}
  for (const [suite, run] of Object.entries(SUITES)) {
    const cases = run(Object.fromEntries(Object.keys(mods).map(k => [k, mods[k]])), corpus)
    results[suite] = cases.map(c => ({ id: c.id, out: canon(c.out) }))
  }
  const counts = { lessons: corpus.lessons, scenes: corpus.scenes.length, answers: corpus.answers.length, pages: corpus.pages.length }
  fs.writeFileSync(args.result, JSON.stringify({ root, layout: args.layout, counts, results }))
}

// First differing path between two canonical values, or null when equal.
function firstDiff(a, b, at = '') {
  if (a === b) return null
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return at || '(root)'
  if (Array.isArray(a) !== Array.isArray(b)) return at || '(root)'
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (!(key in a) || !(key in b)) return `${at}.${key}`
    const d = firstDiff(a[key], b[key], `${at}.${key}`)
    if (d) return d
  }
  return null
}

async function compare() {
  if (!LAYOUTS.includes(args['b-layout'])) throw new Error(`Unknown --b-layout "${args['b-layout']}". Use one of: ${LAYOUTS.join(', ')}.`)
  const a = path.resolve(args.a)
  const b = path.resolve(args.b)
  fs.mkdirSync(args.out, { recursive: true })
  const dir = fs.mkdtempSync(path.join(path.resolve(args.out), 'goldens-'))
  const side = (root, layout, name) => {
    const result = path.join(dir, `${name}.json`)
    execFileSync(process.execPath, [import.meta.filename, '--evaluate', root, '--data', a, '--layout', layout, '--result', result], { stdio: 'inherit' })
    return JSON.parse(fs.readFileSync(result, 'utf8'))
  }
  const left = side(a, 'original', 'side-a')
  const right = side(b, args['b-layout'], 'side-b')
  log('parity.goldens.corpus', left.counts)

  const report = { a, b, bLayout: args['b-layout'], counts: left.counts, suites: {} }
  let failed = 0
  for (const suite of Object.keys(SUITES)) {
    const ca = left.results[suite]
    const cb = right.results[suite]
    const byId = new Map(cb.map(c => [c.id, c]))
    const mismatches = []
    for (const c of ca) {
      const other = byId.get(c.id)
      const diff = other ? firstDiff(c.out, other.out) : '(case missing on side B)'
      if (diff) mismatches.push({ id: c.id, at: diff })
    }
    if (cb.length !== ca.length) mismatches.push({ id: '(case count)', at: `${ca.length} vs ${cb.length}` })
    if (ca.length === 0) mismatches.push({ id: '(no cases)', at: 'suite produced no cases' })
    failed += mismatches.length
    report.suites[suite] = { cases: ca.length, mismatches: mismatches.length, first: mismatches.slice(0, 20) }
    log('parity.goldens.suite', { suite, cases: ca.length, mismatches: mismatches.length, first: mismatches.slice(0, 3) })
  }
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 2))
  log('parity.goldens.done', { passed: failed === 0, mismatches: failed, report: path.join(dir, 'report.json') })
  if (failed) process.exitCode = 1
}

if (args.evaluate) await evaluate()
else if (args.a && args.b) await compare()
else {
  console.error('Usage: node tests/parity/goldens.mjs --a <original checkout> --b <candidate checkout> [--b-layout moved]')
  process.exitCode = 2
}
