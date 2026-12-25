// How good are the courses a weak AI makes with our MCP, beside the best courses we know of? A real course server, a
// real sign-in, a real AI, then a strict reader who is shown both courses and never told whose they are.
//   node bench/run.ts --name before --beside <folder>              makes the matched courses and marks them
//   node bench/run.ts --name again --from <folder> --beside <folder>   marks courses that already exist
//   node bench/run.ts --name after --only python,logic --app ChatGPT --model claude-haiku-5-5
//   node bench/run.ts --name marker --from <folder> --only python --check   is the marker any good?
// A folder holds one file for each request, <id>.json: a course as Syntax saves it, a course in plain parts
// (plain.ts), or an earlier run of this. So --from takes courses made by hand in any AI app, and --beside takes an
// earlier run as well. Everything lands in <--to>/<date>-<name>. docs/running/course-bench.md says how to read it.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { BRIEFS, type Brief } from './briefs.ts'
import { BREAKS } from './broken.ts'
import { MARKS, question, readPair, type Judged, type Mark } from './judge.ts'
import type { Made } from './make.ts'
import { asText, fromCourse, type Plain } from './plain.ts'
import { mean, table, type Pair } from './table.ts'

const { values } = parseArgs({ options: {
  name: { type: 'string', default: 'run' }, to: { type: 'string', default: process.env.SYNTAX_BENCH ?? path.join(import.meta.dirname, 'out') },
  only: { type: 'string' }, set: { type: 'string', default: 'matched' }, from: { type: 'string' }, beside: { type: 'string' }, check: { type: 'boolean' },
  model: { type: 'string', default: 'claude-sonnet-4-6' }, effort: { type: 'string', default: 'low' }, app: { type: 'string', default: 'Bench' },
  channel: { type: 'string', default: 'beta' }, cli: { type: 'string' },
  marker: { type: 'string', default: 'claude-sonnet-5-6' }, 'marker-effort': { type: 'string', default: 'low' }, 'at-once': { type: 'string', default: '1' },
} })
const now = new Date()
const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
const out = path.join(values.to!, `${day}-${values.name}`)
mkdirSync(out, { recursive: true })
const marker = { model: values.marker!, effort: values['marker-effort']! }
const briefs = BRIEFS.filter(brief => (values.only ? values.only.split(',').includes(brief.id) : brief.set === values.set))

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
function load(folder: string, id: string): Plain | undefined {
  const file = path.join(folder, `${id}.json`)
  if (!existsSync(file)) return undefined
  const saved = read(file)
  const course = saved.course ?? saved.document ?? saved
  return course.schemaVersion ? fromCourse(course) : course.lessons ? course : undefined
}
/** Several at a time, never all at once. */
async function each<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.max(1, Number(values['at-once'])) }, async () => { for (let item = queue.shift(); item; item = queue.shift()) await work(item) }))
}

/** A pair, read once in each order. Kept by what was read, so the same pair is never paid for twice. */
async function mark(brief: Brief, id: string, ours: Plain, other: Plain): Promise<Pair> {
  const asks = [brief.asks, ...brief.says ?? []].join('\n\n')
  const made = createHash('sha256').update(JSON.stringify([asText(ours), asText(other), marker, question(['', ''], asks, brief.learner)])).digest('hex').slice(0, 16)
  const file = path.join(out, `${id}.marks.json`)
  if (existsSync(file) && read(file).made === made) return read(file)
  const [a, b] = await Promise.all([readPair([ours, other], asks, brief.learner, marker), readPair([other, ours], asks, brief.learner, marker)])
  const pair: Pair = { made, id, ours: [a.read[0], b.read[1]], other: [a.read[1], b.read[0]], dollars: a.dollars + b.dollars, seconds: a.seconds + b.seconds, tokens: { read: a.tokens.read + b.tokens.read, wrote: a.tokens.wrote + b.tokens.wrote } }
  writeFileSync(file, JSON.stringify(pair, null, 1))
  return pair
}

if (values.check) {
  if (!values.from) throw new Error('--check breaks a course on purpose, so say where it is with --from.')
  const jobs = briefs.flatMap(brief => ['nothing', ...Object.keys(BREAKS)].map(name => ({ brief, name })))
  const lines: string[] = []
  await each(jobs, async ({ brief, name }) => {
    const good = load(values.from!, brief.id)
    if (!good) return
    const pair = await mark(brief, `${brief.id}-${name.replaceAll(' ', '-')}`, name === 'nothing' ? structuredClone(good) : BREAKS[name]!.how(good), good)
    const lost = (part: Mark) => mean(pair.other.map(one => one.marks[part])) - mean(pair.ours.map(one => one.marks[part]))
    const pays = BREAKS[name]?.pays
    lines.push(`${brief.id.padEnd(12)} ${name.padEnd(26)} ${pays ? `${pays} lost ${lost(pays).toFixed(1)}${lost(pays) >= 1.5 ? '' : '   NOT CAUGHT'}` : 'should lose nothing'}   score lost ${(mean(pair.other.map(one => one.score)) - mean(pair.ours.map(one => one.score))).toFixed(1)}   all: ${MARKS.map(part => `${part} ${lost(part).toFixed(1)}`).join(', ')}   $${pair.dollars.toFixed(2)}`)
  })
  const said = `Marker ${marker.model} ${marker.effort}. What each fault put in on purpose costs, out of 10:\n${lines.sort().join('\n')}\n`
  writeFileSync(path.join(out, 'check.txt'), said)
  console.log(said)
  process.exit(0)
}

const maker: { made: Map<string, Made> } = { made: new Map() }
if (!values.from) {
  const missing = briefs.filter(brief => !existsSync(path.join(out, `${brief.id}.json`)))
  if (missing.length) {
    const [{ setupHttp }, { make }] = await Promise.all([import('../test/mcp/setup.ts'), import('./make.ts')])
    const server = await setupHttp()
    await each(missing, async brief => {
      const made = await make(server, brief, { model: values.model!, effort: values.effort!, channel: values.channel!, app: values.app!, cli: values.cli })
      writeFileSync(path.join(out, `${brief.id}.json`), JSON.stringify(made, null, 1))
      console.log(`${brief.id}: ${made.course ? `${made.course.name}, ${made.course.lessons.length} lessons` : `NO COURSE. It said: ${made.said.slice(-300)}`}`)
    })
    await server.close()
  }
}
const from = values.from ?? out
for (const { id } of briefs) if (existsSync(path.join(from, `${id}.json`))) { const saved = read(path.join(from, `${id}.json`)); if (saved.calls) maker.made.set(id, saved) }

const pairs: (Pair | { id: string; why: string })[] = []
await each(briefs, async brief => {
  const ours = load(from, brief.id)
  const other = values.beside && load(values.beside, brief.id)
  pairs.push(!ours ? { id: brief.id, why: 'no course was made, which counts as 0' } : !other ? { id: brief.id, why: 'nothing to stand beside' }
    : await mark(brief, brief.id, ours, other).catch(error => ({ id: brief.id, why: `could not be marked: ${String(error).slice(0, 200)}` })))
})
pairs.sort((a, b) => briefs.findIndex(brief => brief.id === a.id) - briefs.findIndex(brief => brief.id === b.id))
const said = table(`${day}-${values.name}`, pairs, maker.made, { marker, maker: values.from ? `courses from ${path.basename(from)}` : `${values.model} ${values.effort} as ${values.app}, ${values.channel}` })
writeFileSync(path.join(out, 'table.md'), said)
console.log(said)
process.exit(0)
