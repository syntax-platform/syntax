// How good are the courses a weak AI makes with our MCP? A real course server, a real sign-in, a real AI, then one
// strong reader who marks what it made. Run it before and after a change to the words or the rules:
//   node bench/run.ts --name before                       the practice requests, with Sonnet at low effort
//   node bench/run.ts --name after --only java,ww1 --model haiku --channel beta
//   node bench/run.ts --name command --cli ~/syntax-cli   the same, through Syntax's command in place of the MCP
//   node bench/run.ts --judge ~/some/course.json --as java   marks a course that already exists
// Everything lands in bench/out/<name>, which git ignores. Each course costs about as much as making it by hand would.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { setupHttp } from '../test/mcp/setup.ts'
import { ask, type Call } from './ai.ts'
import { BRIEFS, type Brief } from './briefs.ts'
import { judge, MARKS, type Judged } from './judge.ts'
import { measure } from './measure.ts'

const { values } = parseArgs({ options: {
  name: { type: 'string', default: 'run' }, only: { type: 'string' }, fresh: { type: 'boolean' }, model: { type: 'string', default: 'sonnet' },
  effort: { type: 'string', default: 'low' }, channel: { type: 'string', default: 'beta' }, judge: { type: 'string' }, as: { type: 'string', default: 'java' }, cli: { type: 'string' },
} })
const out = path.join(import.meta.dirname, 'out', values.name)
mkdirSync(out, { recursive: true })
const save = (file: string, value: unknown) => writeFileSync(path.join(out, file), typeof value === 'string' ? value : JSON.stringify(value, null, 1))

function row(id: string, judged: Judged | undefined, facts: Record<string, unknown>) {
  console.log(`${id.padEnd(15)} ${String(judged?.score ?? '-').padStart(3)}  ${Object.keys(MARKS).map(mark => `${mark} ${judged?.marks[mark as keyof typeof MARKS] ?? '-'}`).join('  ')}\n${' '.repeat(20)}${Object.entries(facts).map(([name, value]) => `${name} ${value}`).join(' · ')}`)
}

if (values.judge) {
  const file = JSON.parse(readFileSync(values.judge, 'utf8'))
  const one = Array.isArray(file) ? file[0] : file
  const course = one.document ?? one.course ?? one
  const brief = BRIEFS.find(b => b.id === values.as)!
  const judged = await judge(course, brief.asks, brief.learner)
  row(path.basename(values.judge, '.json').slice(0, 15), judged, measure(course))
  save(`${path.basename(values.judge, '.json')}.judged.json`, judged)
  process.exit(0)
}

const asked = BRIEFS.filter(brief => (values.only ? values.only.split(',').includes(brief.id) : !!brief.fresh === !!values.fresh))
const server = await setupHttp()

async function one(brief: Brief) {
  const user = `user_${brief.id}`
  const { tokens } = await server.connect(user, 'Bench', { channel: values.channel })
  const { text, calls, cost, seconds } = await ask({ prompt: brief.asks, model: values.model!, effort: values.effort!, mcp: { url: `${server.base}/mcp`, token: tokens.access_token }, cli: values.cli })
  save(`${brief.id}.calls.json`, calls)
  save(`${brief.id}.said.md`, text)
  const { body } = await server.call('GET', '/api/courses', user)
  const made = body.courses?.[0]
  const facts = { calls: calls.length, refused: calls.filter((call: Call) => call.refused).length, dollars: cost.toFixed(2), seconds }
  if (!made) return { brief, judged: undefined, facts }
  const { course } = (await server.call('GET', `/api/courses/${made.id}`, user)).body
  save(`${brief.id}.course.json`, course)
  const judged = await judge(course, brief.asks, brief.learner, text).catch(error => void console.error(brief.id, 'could not be judged:', String(error)))
  if (judged) save(`${brief.id}.judged.json`, judged)
  return { brief, judged: judged ?? undefined, facts: { ...measure(course), ...facts } }
}

const done = await Promise.all(asked.map(one))
await server.close()
for (const { brief, judged, facts } of done) row(brief.id, judged, facts)
// A course that was never made counts as nothing, not as absent.
const score = Math.round(done.reduce((sum, { judged }) => sum + (judged?.score ?? 0), 0) / done.length)
console.log(`\n${values.name}: ${score} of 100`)
save('score.json', { score, model: values.model, effort: values.effort, courses: done.map(({ brief, judged, facts }) => ({ id: brief.id, score: judged?.score ?? 0, marks: judged?.marks, ...facts })) })
process.exit(0)
