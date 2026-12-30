import { describe, expect, it } from 'vitest'
import { applyOps, craftFixes, craftProblems, craftProblemsAdded, OFFERED, offeredOf, wordsFor, type CourseDoc, type LessonDoc, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { checkPlan, lessonFixes, lessonProblems, planFixes, SUBJECT_KEYS, type Plan } from '../src/plan.js'

const lessonTypes = courseLessonTypes()
/** What may be offered one day: the few, those with tap and type alone, and one kind only. */
const LISTS = {
  few: ['text', 'passage', 'choose-one', 'choose-many', 'build-from-tiles', 'fill-gaps', 'put-in-order', 'match-pairs', 'keypad', 'plot', 'write-code'],
  tapAndType: ['text', 'choose-one', 'keypad'],
  one: ['text', 'choose-one'],
}
const NAME = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|read-code|write-code|keypad)\b|\bplot(?= \(|:|,)|'plot'/g
const namedIn = (text: string) => new Set(text.match(NAME)?.map(kind => kind.replaceAll("'", '')) ?? [])
const page = (id: string, kind: string, input: unknown = lessonTypes.get(kind)!.example) => ({ id, kind, input }) as PageDoc
const planFor = (subject: Plan['subject'], topic: string, by = 'choose-one: what happens now') => ({
  subject, topic, learner: 'new to it', level: 'beginner', name: 'A Course', goal: 'Do something with it that they could not do before.', knows: [], later: [],
  lessons: ['one', 'two'].map(id => ({ id, name: id, can: 'do it', asks: 'Why is it so?', teach: 'try it', by, trap: 'the wrong way', words: [] })),
}) as unknown as Plan

describe('the lesson types an AI is offered', () => {
  it('names only types there are', () => {
    expect(OFFERED.filter(kind => !lessonTypes.get(kind))).toEqual([])
    expect(new Set(OFFERED).size).toBe(OFFERED.length)
  })

  it('never leaves a fix empty, or naming a kind that cannot be made', () => {
    // These are only said of a page of that kind, which exists already.
    const own = ['yes-or-no', 'which-first', 'orders-steps', 'idle-line']
    for (const [list, names] of Object.entries(LISTS)) for (const [code, fix] of Object.entries({ ...craftFixes, ...planFixes, ...lessonFixes })) {
      const said = wordsFor(fix, offeredOf(lessonTypes, names))
      expect([...namedIn(said)].filter(kind => !names.includes(kind)), `${list} ${code}`).toEqual([])
      // Nobody is told to make an answer where nothing offered can hold one.
      const silent = list !== 'few' && ['only-picks', 'only-choosing', 'one-kind-only', 'mostly-picks', ...own].includes(code)
      if (!silent) expect(said, `${list} ${code}`).toMatch(/\w{3}.*[.?"]$/s)
    }
  })

  it('refuses a new page of another lesson type and says what to send, and leaves the old one alone', () => {
    const offers = offeredOf(lessonTypes, LISTS.few)
    const lesson = (...pages: PageDoc[]): LessonDoc => ({ id: 'l', name: 'Bulbs', pages })
    const course = (...pages: PageDoc[]) => ({ schemaVersion: 2, kind: 'course', id: 'c', name: 'C', lessons: [lesson(...pages)] }) as unknown as CourseDoc
    const old = course(page('a', 'change-and-see'), page('b', 'choose-one'))
    const refused = (before: CourseDoc, after: CourseDoc) => craftProblemsAdded(before, after, lessonTypes, offers).filter(({ code }) => code === 'kind-not-offered')
    expect(craftProblems(old, lessonTypes, offers).find(({ code }) => code === 'kind-not-offered')).toMatchObject({ at: 'lessons[0].pages[0]', fix: expect.stringMatching(/another lesson type: .*keypad/) })
    expect(craftProblems(old, lessonTypes).some(({ code }) => code === 'kind-not-offered')).toBe(true)
    const changed = applyOps(old, [{ op: 'page.set', args: { lessonId: 'l', pageId: 'a', task: 'Try it' } }], lessonTypes)
    if (!changed.ok) throw new Error(changed.error)
    expect(refused(old, changed.course)).toEqual([])
    expect(refused(old, course(...old.lessons[0]!.pages, page('c', 'solve-clues')))).toHaveLength(1)
    expect(refused(old, course(page('a', 'solve-clues'), page('b', 'choose-one')))).toHaveLength(1)
  })

  it('checks a plan and a lesson only for what can be made', () => {
    const sent = (by: string, subject: Plan['subject'] = 'science') => ({ ...planFor(subject, 'x', by), key: 'k' }) as never
    const codes = (by: string, names: readonly string[]) => {
      const checked = checkPlan(sent(by), [], [], offeredOf(lessonTypes, names))
      return checked.ok ? [] : [...new Set(checked.problems.map(({ code }) => code))]
    }
    expect(codes('keypad: how long two pumps take', OFFERED)).not.toContain('plan-other-page')
    expect(codes('keypad: how long two pumps take', LISTS.few)).not.toContain('plan-other-page')
    expect(codes('change-and-see: add pumps', LISTS.few)).toContain('plan-other-page')
    const picks = ['a', 'b', 'c', 'd', 'e'].map(id => page(id, 'choose-one'))
    const found = (names: readonly string[]) => lessonProblems(planFor('science', 'x'), { lessons: [{ id: 'before', name: 'Before', pages: [] }] }, { id: 'one', name: 'one', pages: picks }, [], offeredOf(lessonTypes, names)).filter(({ code }) => code === 'mostly-picks')
    expect(found(LISTS.one)).toEqual([])
    expect(found(LISTS.tapAndType)[0]!.fix).toMatch(/keypad for a number to work out\.$/)
  })

  it('takes out what names another kind and keeps the rest of the line', () => {
    const offers = offeredOf(lessonTypes, LISTS.tapAndType)
    expect(wordsFor('Do it: give a case (keypad, fill-gaps). put-in-order is for causes. Then stop.', offers)).toBe('Do it: give a case (keypad). Then stop.')
    expect(wordsFor('- fill-gaps for lines; keypad for a number.\n- put-in-order for causes.\n- Read it.', offers)).toBe('- keypad for a number.\n- Read it.')
  })
})

describe('the same question with one thing changed', () => {
  const pump = (n: number) => page(`p${n}`, 'keypad', { prompt: `A pool takes 12 hours with one pump. How many hours does it take with ${n} pumps of the same size?`, sameAs: String(12 / n), form: 'number', mistakes: [{ entry: '12', say: 'That is one pump.' }], whyRight: 'They share it.' })
  const codes = (...pages: PageDoc[]) => craftProblems({ lessons: [{ id: 'l', name: 'Pumps', pages }] }, lessonTypes).filter(({ code }) => code === 'asked-twice').map(({ at }) => at)
  it('may come three times, and is a drill the fourth', () => {
    expect(codes(pump(2), pump(3), pump(4))).toEqual([])
    expect(codes(pump(2), pump(3), pump(4), pump(6))).toEqual(['lessons[0].pages[3]'])
    expect(codes(pump(2), pump(3), page('t', 'text'), pump(4))).toEqual([])
    const word = (id: string, right: string) => page(id, 'choose-one', { prompt: 'Which word fits?', answer: 'a', choices: [{ id: 'a', label: right }, { id: 'b', label: 'shut', hint: 'Read it again.' }], why: 'It fits.' })
    expect(codes(word('a', 'at'), word('b', 'on'), word('c', 'in'), word('d', 'by'))).toEqual([])
    expect(codes(pump(2), { ...pump(2), id: 'again' })).toEqual(['lessons[0].pages[1]'])
  })
})
