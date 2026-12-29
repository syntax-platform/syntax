// Every example in the skills passes Syntax's own checks, every link leads to a file, and every name in backticks is a
// skill, a lesson type or a level. A small AI copies examples as they are, so a broken one teaches it to break pages.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { LEVELS, offeredOf } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import { checkPlan, lessonProblems, tidyPages, withoutExtras } from '@syntax-platform/course/plan'
import { SKILLS } from '../src/directions.ts'

const kinds = offeredOf(courseLessonTypes())
const cli = fileURLToPath(new URL('cli.js', import.meta.resolve('@syntax-platform/course')))
const run = (...args: string[]) => new Promise<string>(done => execFile('node', [cli, ...args, '--json'], { encoding: 'utf8', timeout: 60_000 }, (error, out, err) => done(out || err || String(error))))
const folder = mkdtempSync(`${tmpdir()}/syntax-skills-`)

const files = SKILLS.flatMap(skill => [{ skill, path: 'SKILL.md', text: skill.text }, ...(skill.files ?? []).map(file => ({ skill, ...file }))])
const names = new Set([...SKILLS.map(skill => skill.name), ...kinds.list().map(({ kind }) => kind), ...LEVELS])
const where = (file: (typeof files)[number]) => `${file.skill.name}/${file.path}`

it('names only skills, lesson types and levels, links only to files there are, and has no long dash', () => {
  for (const file of files) {
    assert.doesNotMatch(file.text, /[\u2013\u2014]/, where(file))
    for (const [, to] of file.text.matchAll(/\]\(([^)#:]+\.md)\)/g)) {
      const path = new URL(to!, `file:///${file.path}`).pathname.slice(1)
      assert.ok(file.skill.files?.some(one => one.path === path), `${where(file)} links to ${to}, which is not there`)
    }
    if (file.path.startsWith('topics/')) continue
    for (const [, name] of file.text.matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)) assert.ok(names.has(name!), `${where(file)} names \`${name}\`, which is no skill, lesson type or level`)
  }
})

it('gives every skill a short first part that tools hand out, and bad and good examples', () => {
  for (const skill of SKILLS) {
    assert.match(skill.body, /\*\*Bad\.\*\*[^\n]+[\s\S]+\*\*Good\.\*\*[^\n]+/, skill.name)
    const words = skill.first!.split(/\s+/).length
    assert.ok(words <= (skill.given === 'subject' ? 220 : 90), `${skill.name}: ${words} words before its first ##`)
  }
})

async function proves(at: string, json: string, n: number): Promise<string[]> {
  let sent: any
  try { sent = JSON.parse(json) } catch (error) { return [`${at}: not JSON, ${(error as Error).message}`] }
  if (sent.lessons && sent.subject) {
    const done = checkPlan({ ...sent, key: 'x' }, [], [], kinds)
    return done.ok ? [] : [`${at}: the plan ${JSON.stringify(done.problems)}`]
  }
  if (sent.ops) {
    const { lessonId: _, pageId, ...page } = sent.ops.find((op: any) => op.op === 'page.set').args
    sent = { kind: pageId.replace(/-\d+$/, ''), ...page }
  }
  const whole = Array.isArray(sent)
  const pages = withoutExtras(tidyPages(whole ? sent : [sent], 'x'), kinds) as any[]
  const path = `${folder}/${n}.syntax`
  writeFileSync(path, JSON.stringify({ id: 'c', name: 'Check Me', subject: 'Maths', description: 'Checks one page.', lessons: [{ id: 'l', name: 'One Page', pages }] }))
  const worked = await run('work', path)
  try {
    if (!JSON.parse(worked).ok) return [`${at}: work refused the example: ${worked.slice(0, 500)}`]
  } catch { return [`${at}: work did not finish: ${worked.slice(0, 500)}`] }
  const said = await run('check', path)
  let checked: any
  try { checked = JSON.parse(said) } catch { return [`${at}: check gave no answer: ${said.slice(0, 300)}`] }
  // Remarks about a whole lesson say nothing about one page shown alone.
  const own = [...checked.problems ?? [], ...checked.warnings ?? [], ...checked.notes ?? []].filter((one: any) => typeof one !== 'string' && (whole || /pages\[/.test(one.at ?? '')))
  if (own.length || !whole) return own.length ? [`${at}: ${JSON.stringify(own).slice(0, 600)}`] : []
  const code = at.includes('teaching-code')
  const made = checkPlan({ subject: code ? 'code' : 'maths', topic: code ? 'Python' : 'Fences', level: 'middle-school', learner: 'x', key: 'x', name: code ? 'Loops in Python' : 'Fences and Fields', goal: code ? 'Change the stopping condition of a loop.' : 'work out the best pen', lessons: [{ name: 'One Page', can: 'work out the best pen', by: code ? 'run-code: change it' : 'keypad: work out the area', asks: 'Why?', teach: 'Because.', trap: 'adds and gets 10', words: code ? [{ word: 'loop', means: 'lines that run again and again' }] : [] }] }, [], [], kinds)
  if (!made.ok) return [`${at}: the test plan ${JSON.stringify(made.problems)}`]
  const { readFileSync } = await import('node:fs')
  const lesson = { ...JSON.parse(readFileSync(path, 'utf8')).lessons[0], id: made.plan.lessons[0]!.id }
  return lessonProblems(made.plan, { lessons: [{ id: 'before', name: 'Before', pages: [] }] }, lesson, [], kinds).map(problem => `${at}: the whole lesson ${JSON.stringify(problem)}`)
}

it('has examples that Syntax takes as they are: every page, plan and lesson', async () => {
  const samples = files.flatMap(file => [...file.text.matchAll(/```json\n([\s\S]*?)^```$/gm)].map(([, json]) => ({ at: where(file), json: json! })))
  assert.ok(samples.length > 25)
  const queue = samples.map((sample, n) => ({ ...sample, n }))
  const faults: string[] = []
  await Promise.all(Array.from({ length: 6 }, async () => { for (let next; (next = queue.shift());) faults.push(...await proves(next.at, next.json, next.n)) }))
  assert.deepEqual(faults, [])
})
