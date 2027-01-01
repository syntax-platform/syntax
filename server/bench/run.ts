// Does a change to the MCP make better courses? A real course server, a real sign-in, a small AI that has only Syntax's
// own tools, then other AIs that solve and mark what it made. From the top folder:
//   npm run test:courses -- --name before
//   npm run test:courses -- --name after --against server/bench/out/before
//   npm run test:courses -- --name again --again <folder>    marks the courses of an earlier test again, making none
//   npm run test:courses -- --name before --go-on       makes only the courses that a usage limit or a failure left out
// Also: --out <folder> (else server/bench/out/<name>), --runs 1 to 6 (2, so that luck is measured; 4 tells a rise of 6 marks from it), --only java,optics,
// --model (the writer, else haiku). It names no tool and no part of a course file's plan, so it keeps working when they change.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import type { CourseDoc } from '@syntax-platform/course'
import { ask, closeChat, type Answer, type Call } from './ai.ts'
import { BRIEFS, type Brief } from './briefs.ts'
import { reachedLimit, report, type Made, type Result } from './report.ts'

const { values } = parseArgs({ options: {
  name: { type: 'string', default: 'run' }, out: { type: 'string' }, runs: { type: 'string', default: '2' }, only: { type: 'string' },
  model: { type: 'string', default: 'haiku' }, against: { type: 'string' }, again: { type: 'string' }, 'go-on': { type: 'boolean', default: false },
} })
const top = path.join(import.meta.dirname, '../..')
/** Folders are named from where the command was typed. */
const from = (folder: string) => path.resolve(process.env.INIT_CWD ?? process.cwd(), folder)
const out = values.out ? from(values.out) : path.join(import.meta.dirname, 'out', values.name)
const stop = (words: string): never => { console.error(words); process.exit(1) }

const read = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'))
const before = values.against ? read<Result>(path.join(from(values.against), 'result.json')) : undefined
const source = values.again ? from(values.again) : undefined
const earlier = source ? read<Result>(path.join(source, 'result.json')) : undefined
const unfinished = values['go-on'] ? read<Result>(path.join(out, 'result.json')) : undefined
const runs = (earlier ?? unfinished)?.runs ?? Number(values.runs)
if (![1, 2, 3, 4, 5, 6].includes(runs)) stop('--runs is a number from 1 to 6.')
const only = values.only?.split(',')
if (only?.some(id => !BRIEFS.some(brief => brief.id === id))) stop(`--only takes: ${BRIEFS.map(brief => brief.id).join(', ')}.`)
const briefs = BRIEFS.filter(brief => !only || only.includes(brief.id))
if (!unfinished && existsSync(path.join(out, 'result.json'))) stop(`${out} already holds a test. Give this one another --name or --out, or finish it with --go-on.`)
for (const folder of ['courses', 'marks', 'chats']) mkdirSync(path.join(out, folder), { recursive: true })
const save = (file: string, value: unknown) => writeFileSync(path.join(out, file), typeof value === 'string' ? value : JSON.stringify(value, null, 1))

// The server takes the course rules as they are built, so they are built as they are now.
execFileSync('npm', ['run', 'build'], { cwd: path.join(top, 'packages/course'), stdio: 'ignore', timeout: 300_000 })
const { setupHttp } = await import('../test/mcp/setup.ts')
const { judge, JUDGE, promptFor } = await import('./judge.ts')
const { check, CHECKER, SOLVER } = await import('./solve.ts')

const WRITER_EFFORT = 'low'
/** A person who is asked something, or given the first lesson alone, says this. Once, to every course alike. */
const CARRY_ON = 'If the course is not finished, or you are waiting for me, decide for yourself and finish all of it now. If it is all made, only say that it is done.'
const yardstick = createHash('sha256').update(JSON.stringify([BRIEFS, promptFor('', ''), JUDGE, SOLVER, CHECKER, values.model, WRITER_EFFORT, CARRY_ON])).digest('hex').slice(0, 12)
const git = (...args: string[]) => execFileSync('git', args, { cwd: top, encoding: 'utf8' }).trim()
const version = earlier?.version ?? `${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain', '--', 'packages', 'server/src', 'src') ? ' with uncommitted changes' : ''}`

if (unfinished && unfinished.yardstick !== yardstick) stop('This test was begun with other requests, models or marking words, so it cannot go on.')
if (unfinished && git('diff', '--name-only', unfinished.version.split(' ')[0]!, '--', 'packages', 'server/src')) stop(`This test was begun on ${unfinished.version}, and Syntax has changed since. Go on from a copy of that version.`)

const started = Date.now()
const calls = { ...(unfinished?.calls ?? { writer: 0, reader: 0 }) }
const dollars = { ...(unfinished?.dollars ?? { writer: 0, reader: 0 }) }
const models = new Set(unfinished?.models)
function count(role: keyof typeof calls, asked: Answer[]) {
  for (const one of asked) {
    calls[role]++
    dollars[role] += one.cost
    for (const model of one.models) models.add(model)
  }
}

const server = source ? undefined : await setupHttp()

/** The course the AI made: the fullest, if it began more than one. */
async function write(brief: Brief, run: number): Promise<{ course?: CourseDoc; calls: Call[]; asksAgain: boolean; said: string }> {
  const user = `user_${brief.id}_${run}`
  const { tokens } = await server!.connect(user, 'Claude', { channel: 'beta' })
  const mcp = { url: `${server!.base}/mcp`, token: tokens.access_token as string }
  const first = await ask({ prompt: brief.asks, model: values.model, effort: WRITER_EFFORT, mcp, minutes: 20 })
  const turns = [first]
  if (!first.failed && !brief.closed) turns.push(await ask({ prompt: CARRY_ON, model: values.model, effort: WRITER_EFFORT, mcp, chat: first.chat, minutes: 20 }))
  closeChat(first.chat)
  count('writer', turns)
  save(`chats/${brief.id}-${run}.json`, turns.map(({ text, calls, failed, seconds }) => ({ failed, seconds, said: text, calls })))
  const { body } = await server!.call('GET', '/api/courses', user)
  const made: CourseDoc[] = []
  for (const { id } of body.courses ?? []) made.push((await server!.call('GET', `/api/courses/${id}`, user)).body.course)
  const pages = (course: CourseDoc) => course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)
  const course = made.sort((a, b) => pages(b) - pages(a)).find(course => pages(course) > 0)
  const failed = turns.find(turn => turn.failed)?.failed
  if (failed) throw new Error(`The writing AI failed: ${failed.slice(0, 300)}`)
  return { course, calls: turns.flatMap(turn => turn.calls), asksAgain: !!turns[1]?.calls.length, said: first.text }
}

/** Set when the account has no use left. Nothing more is begun, and what was going on counts as not run. */
let limit: string | undefined

async function one(brief: Brief, run: number): Promise<Made> {
  const file = `${brief.id}-${run}`
  const made: Made = { brief: brief.id, run, lessons: 0, pages: 0, asksAgain: false, refused: 0, sent: 0 }
  try {
    let course: CourseDoc | undefined
    if (source) {
      const old = earlier!.made.find(one => one.brief === brief.id && one.run === run)
      if (!old) throw new Error('The earlier test has no course here.')
      Object.assign(made, { asksAgain: old.asksAgain, refused: old.refused, sent: old.sent, triedOn: old.triedOn, said: old.said })
      const saved = path.join(source, 'courses', `${file}.syntax`)
      if (existsSync(saved)) course = read(saved)
    } else {
      const written = await write(brief, run)
      course = written.course
      const { calls } = written
      Object.assign(made, { asksAgain: written.asksAgain, refused: calls.filter(call => call.refused).length, sent: calls.reduce((sum, { answer }) => sum + answer.length, 0), said: written.said })
      const refusedAt = calls.findIndex(call => call.refused)
      if (brief.closed) made.triedOn = refusedAt < 0 ? 0 : calls.length - refusedAt - 1
    }
    if (!course) return made
    delete made.said
    save(`courses/${file}.syntax`, course)
    made.lessons = course.lessons.length
    made.pages = course.lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0)
    if (brief.closed) return made
    const [marked, checked] = await Promise.all([judge(course, brief.asks, brief.learner), check(course)])
    count('reader', [...marked.asked, ...checked.asked])
    Object.assign(made, { judged: marked.judged, checked: checked.checked })
    save(`marks/${file}.json`, { ...marked.judged, ...checked.checked })
  } catch (error) {
    made.broken = error instanceof Error ? error.message : String(error)
    if (reachedLimit(made.broken)) limit = made.broken
  }
  console.log(`${file.padEnd(14)} ${made.broken ? `FAILED ${made.broken}` : `mark ${made.judged?.score ?? 0}, ${made.lessons} lessons, ${made.checked?.faults.length ?? 0} faulty answers`}`)
  return made
}

const waiting = briefs.flatMap(brief => Array.from({ length: runs }, (_, n) => [brief, n + 1] as const))
  .filter(([brief, run]) => !unfinished?.made.some(one => one.brief === brief.id && one.run === run && !one.broken))
const made: Made[] = unfinished?.made.filter(one => !one.broken) ?? []
/** Three courses at a time: more, and the AI service starts refusing. */
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next = waiting.shift(); next; next = limit ? undefined : waiting.shift()) {
    const done = await one(...next)
    if (!reachedLimit(done.broken)) made.push(done)
  }
}))
await server?.close()

made.sort((a, b) => BRIEFS.findIndex(x => x.id === a.brief) - BRIEFS.findIndex(x => x.id === b.brief) || a.run - b.run)
const result: Result = {
  name: unfinished?.name ?? values.name, date: new Date().toISOString().slice(0, 10), version, yardstick, writer: earlier?.writer ?? values.model,
  models: [...models].sort(), runs, made, calls, dollars, minutes: (unfinished?.minutes ?? 0) + Math.round((Date.now() - started) / 60_000),
  ...(limit ? { stopped: limit } : {}),
}
save('result.json', result)
save('report.md', report(result, before, out))
console.log(`\n${path.join(out, 'report.md')}`)
if (limit) console.log(`Stopped: ${limit}\nFinish it later with the same words and --go-on.`)
process.exit(limit || made.some(one => one.broken) ? 1 : 0)
