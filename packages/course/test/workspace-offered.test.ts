import { describe, expect, it } from 'vitest'
import { rulesOf, WORK_LANGUAGES } from '../src/languages/index.js'
import { OFFERED, offeredOf, type LessonDoc, type PageDoc } from '../src/index.js'
import { courseKinds } from '../src/parts/index.js'
import { howToPlan, lessonProblems, planKept, type Plan } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const all = courseKinds()
const offers = offeredOf(all)
const planOf = (topic: string, by = 'workspace: finish a method that adds up a sale') => ({
  subject: 'code', topic, learner: 'new to it', level: 'high-school', name: 'A Course', goal: 'Write a till.', knows: [], later: [],
  lessons: [{ id: 'one', name: 'One Sale', can: 'write a method', asks: 'How does a number come back?', teach: '`return` hands it back', by, trap: 'printing it', words: [{ word: 'method', means: 'a piece with a name' }, { word: 'function', means: 'the same in Python' }, { word: 'return', means: 'hands a value back' }] }, { id: 'two', name: 'Two', can: 'x', asks: 'Why?', teach: 'y', by, trap: 'z', words: [] }],
}) as unknown as Plan
const row = (topic: string) => planKept(planOf(topic), 'c', null, offers).split('\n').find(line => line.startsWith('- workspace:'))

describe('a workspace is offered', () => {
  it('on a language it runs, with that language alone and its proved example', () => {
    const java = planKept(planOf('Java'), 'c', null, offers)
    expect(row('Java')).toContain('Main.java runs')
    expect(java).toContain('static int price')
    expect(java).not.toContain('main.py')
    expect(java).not.toContain('- run-code:')
    expect(row('Python')).toContain('main.py runs')
    expect(planKept(planOf('Python'), 'c', null, offers)).not.toContain('Main.java')
    for (const topic of ['JavaScript', 'HTML', 'Git']) expect(row(topic), topic).toBeUndefined()
    expect(howToPlan({ subject: 'code', topic: 'Java', level: 'beginner', request: 'ready' }, undefined, offers)).toMatch(/learned by: workspace \(/)
  })
  it('and never beside a page that is written in Python, on a course about Java', () => {
    const asked = (topic: string) => howToPlan({ subject: 'code', topic, level: 'beginner', request: 'ready' }, undefined, offers)
    for (const text of [planKept(planOf('Java loops'), 'c', null, offers), asked('Java loops')]) expect(text).not.toMatch(/(?:drive-rover|run-code)(?: \(|:)/)
    for (const text of [planKept(planOf('Python loops'), 'c', null, offers), asked('Python loops')]) expect(text).toMatch(/drive-rover(?: \(|:)/)
  })
  it('as one page and nothing beside it, and never to tools that do not know it', () => {
    const said = planKept(planOf('Java'), 'c', null, offers)
    expect(said).toContain('It is one page, a workspace, and nothing beside it.')
    expect(said).not.toContain('At most three of its pages pick')
    const older = offeredOf(all, OFFERED.filter(kind => kind !== 'workspace'))
    for (const text of [planKept(planOf('Java', 'keypad: what it prints'), 'c', null, older), howToPlan({ subject: 'code', topic: 'Java', level: 'beginner', request: 'ready' }, undefined, older)]) expect(text).not.toMatch(/\bworkspace\b/i)
  })
})

describe('a workspace is checked', () => {
  const page = (id: string, kind: string, input: unknown = all.get(kind)!.example) => ({ id, kind, input }) as PageDoc
  const codes = (...pages: PageDoc[]) => lessonProblems(planOf('Java'), null, { id: 'one', name: 'One Sale', pages } as LessonDoc, [], offers).map(({ code }) => code)
  it('as a lesson of one page', () => {
    expect(codes(page('a', 'workspace'))).toEqual([])
    expect(codes(page('a', 'workspace'), page('b', 'keypad'))).toContain('workspace-not-alone')
  })
  it('and refused with what happened when its solution is wrong', () => {
    const { example } = rulesOf('java')
    const wrong = { ...example, files: example.files.map(file => (file.solution ? { ...file, solution: file.solution.replace('>= 10', '> 10') } : file)) }
    const refused = workPage('workspace', wrong)
    expect(refused).toMatchObject({ ok: false, problems: [{ at: 'files[0].solution', code: 'workspace-solution-fails' }] })
    expect(JSON.stringify(refused)).toMatch(/tests\[2\].*40.*45|tests\[2\].*45.*40/)
    for (const language of WORK_LANGUAGES) for (const good of [rulesOf(language).example, rulesOf(language).sample]) expect(workPage('workspace', good), language).toMatchObject({ ok: true })
  }, 60_000)
})
