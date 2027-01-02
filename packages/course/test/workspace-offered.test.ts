import { describe, expect, it } from 'vitest'
import { rulesOf, WORK_LANGUAGES } from '../src/languages/index.js'
import { OFFERED, offeredOf, type LessonDoc, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { lessonProblems, type Plan } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const all = courseLessonTypes()
const offers = offeredOf(all)
const planOf = (topic: string, by = 'workspace: finish a method that adds up a sale') => ({
  subject: 'coding', topic, learner: 'new to it', level: 'high-school', name: 'A Course', goal: 'Write a till.', description: 'Work out a new case alone.', knows: [], later: [],
  lessons: [{ id: 'one', name: 'One Sale', can: 'write a method', asks: 'How does a number come back?', teach: '`return` hands it back', by, trap: 'printing it', words: [{ word: 'method', means: 'a piece with a name' }, { word: 'function', means: 'the same in Python' }, { word: 'return', means: 'hands a value back' }] }, { id: 'two', name: 'Two', can: 'x', asks: 'Why?', teach: 'y', by, trap: 'z', words: [] }],
}) as unknown as Plan

describe('a workspace is checked', () => {
  const page = (id: string, kind: string, input: unknown = all.get(kind)!.example) => ({ id, kind, input }) as PageDoc
  const codes = (...pages: PageDoc[]) => lessonProblems(planOf('Java'), { lessons: [{ id: 'before', name: 'Before', pages: [] }] }, { id: 'one', name: 'One Sale', pages } as LessonDoc, [], offers).map(({ code }) => code)
  it('as a lesson of one page', () => {
    expect(codes(page('a', 'workspace', rulesOf('java').example))).toEqual([])
    expect(codes(page('a', 'workspace', rulesOf('python').example))).toEqual(['wrong-language'])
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
