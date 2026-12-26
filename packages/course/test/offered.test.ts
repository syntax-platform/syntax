import { describe, expect, it } from 'vitest'
import { applyOps, craftFixes, craftProblems, craftProblemsAdded, OFFERED, offeredOf, wordsFor, type CourseDoc, type LessonDoc, type PageDoc } from '../src/index.js'
import { courseKinds } from '../src/parts/index.js'
import { afterLesson, checkPlan, howToPlan, lessonFixes, lessonProblems, planFixes, planGoesOn, planKept, SUBJECT_KEYS, type Plan } from '../src/plan.js'

const kinds = courseKinds()
/** What may be offered one day: the few, those with tap and type alone, and one kind only. */
const LISTS = {
  few: ['text', 'passage', 'choose-one', 'choose-many', 'build-from-tiles', 'fill-gaps', 'put-in-order', 'match-pairs', 'keypad', 'plot', 'write-code'],
  tapAndType: ['text', 'choose-one', 'keypad'],
  one: ['text', 'choose-one'],
}
const TOPICS = ['x', 'Python', 'HTML', 'Circuits', 'Probability', 'Quadratic equations', 'Logic puzzles', 'World War Two', 'Spanish']
const NAME = /\b(?:change-and-see|solve-clues|match-pairs|put-in-order|fill-gaps|build-from-tiles|choose-one|choose-many|read-code|write-code|keypad)\b|\bplot(?= \(|:|,)|'plot'/g
const namedIn = (text: string) => new Set(text.match(NAME)?.map(kind => kind.replaceAll("'", '')) ?? [])
const page = (id: string, kind: string, input: unknown = kinds.get(kind)!.example) => ({ id, kind, input }) as PageDoc
const planFor = (subject: Plan['subject'], topic: string, by = 'choose-one: what happens now') => ({
  subject, topic, learner: 'new to it', level: 'beginner', name: 'A Course', goal: 'Do something with it that they could not do before.', knows: [], later: [],
  lessons: ['one', 'two'].map(id => ({ id, name: id, can: 'do it', asks: 'Why is it so?', teach: 'try it', by, trap: 'the wrong way', words: [] })),
}) as unknown as Plan

describe('the kinds an AI is offered', () => {
  it('names only kinds there are', () => {
    expect(OFFERED.filter(kind => !kinds.get(kind))).toEqual([])
    expect(new Set(OFFERED).size).toBe(OFFERED.length)
  })

  for (const [list, names] of Object.entries(LISTS)) it(`says nothing of any other kind, on any subject: ${list}`, () => {
    const offers = offeredOf(kinds, names)
    for (const subject of SUBJECT_KEYS) for (const topic of TOPICS) {
      const plan = planFor(subject, topic, 'change-and-see: add bulbs until it is dim')
      const course = { lessons: [{ id: 'one', name: 'one', pages: [page('a', 'choose-one')] }] }
      const said = [
        howToPlan({ subject, topic, level: 'beginner', request: 'ready' }, undefined, offers), planKept(plan, 'c', null, offers), planGoesOn(plan, 'c', course, offers), afterLesson(plan, 'c', course, offers),
      ]
      for (const text of said) {
        expect([...namedIn(text)].filter(kind => !names.includes(kind)), `${subject}, ${topic}: ${text.slice(0, 60)}`).toEqual([])
        expect(text).not.toMatch(/\{makes\}|\{asks\}|\bundefined\b| \(\)[ .]| ,|: *[.,]/)
      }
      expect(said[0]).toMatch(/The pages it can be learned by: [a-z]/)
    }
  })

  it('never leaves a fix empty, or naming a kind that cannot be made', () => {
    // These are only said of a page of that kind, which exists already.
    const own = ['yes-or-no', 'which-first', 'orders-steps', 'idle-line']
    for (const [list, names] of Object.entries(LISTS)) for (const [code, fix] of Object.entries({ ...craftFixes, ...planFixes, ...lessonFixes })) {
      const said = wordsFor(fix, offeredOf(kinds, names))
      expect([...namedIn(said)].filter(kind => !names.includes(kind)), `${list} ${code}`).toEqual([])
      // Nobody is told to make an answer where nothing offered can hold one.
      const silent = code === 'plan-nothing-moves' || list !== 'few' && ['only-picks', 'only-choosing', 'one-kind-only', 'mostly-picks', ...own].includes(code)
      if (!silent) expect(said, `${list} ${code}`).toMatch(/\w{3}.*[.?"]$/s)
    }
  })

  it('refuses a new page of another kind and says what to send, and leaves the old one alone', () => {
    const offers = offeredOf(kinds, LISTS.few)
    const lesson = (...pages: PageDoc[]): LessonDoc => ({ id: 'l', name: 'Bulbs', pages })
    const course = (...pages: PageDoc[]) => ({ schemaVersion: 2, kind: 'course', id: 'c', name: 'C', lessons: [lesson(...pages)] }) as unknown as CourseDoc
    const old = course(page('a', 'change-and-see'), page('b', 'choose-one'))
    const refused = (before: CourseDoc, after: CourseDoc) => craftProblemsAdded(before, after, kinds, offers).filter(({ code }) => code === 'kind-not-offered')
    expect(craftProblems(old, kinds, offers).find(({ code }) => code === 'kind-not-offered')).toMatchObject({ at: 'lessons[0].pages[0]', fix: expect.stringMatching(/another kind: .*keypad/) })
    expect(craftProblems(old, kinds).some(({ code }) => code === 'kind-not-offered')).toBe(false)
    const changed = applyOps(old, [{ op: 'page.set', args: { lessonId: 'l', pageId: 'a', task: 'Try it' } }], kinds)
    if (!changed.ok) throw new Error(changed.error)
    expect(refused(old, changed.course)).toEqual([])
    expect(refused(old, course(...old.lessons[0]!.pages, page('c', 'solve-clues')))).toHaveLength(1)
  })

  it('checks a plan and a lesson only for what can be made', () => {
    const sent = (by: string, subject: Plan['subject'] = 'science') => ({ ...planFor(subject, 'x', by), key: 'k' }) as never
    const codes = (by: string, names: readonly string[]) => {
      const checked = checkPlan(sent(by), [], [], offeredOf(kinds, names))
      return checked.ok ? [] : [...new Set(checked.problems.map(({ code }) => code))]
    }
    expect(codes('keypad: how long two pumps take', OFFERED)).toContain('plan-nothing-moves')
    expect(codes('keypad: how long two pumps take', LISTS.few)).not.toContain('plan-nothing-moves')
    expect(codes('change-and-see: add pumps', LISTS.few)).toContain('plan-other-page')
    const picks = ['a', 'b', 'c', 'd', 'e'].map(id => page(id, 'choose-one'))
    const found = (names: readonly string[]) => lessonProblems(planFor('science', 'x'), null, { id: 'one', name: 'one', pages: picks }, [], offeredOf(kinds, names)).filter(({ code }) => code === 'mostly-picks')
    expect(found(LISTS.one)).toEqual([])
    expect(found(LISTS.tapAndType)[0]!.fix).toMatch(/keypad for a number to work out\.$/)
  })

  it('takes out what names another kind and keeps the rest of the line', () => {
    const offers = offeredOf(kinds, LISTS.tapAndType)
    expect(wordsFor('Do it: give a case (keypad, fill-gaps). put-in-order is for causes. Then stop.', offers)).toBe('Do it: give a case (keypad). Then stop.')
    expect(wordsFor('- fill-gaps for lines; keypad for a number.\n- put-in-order for causes.\n- Read it.', offers)).toBe('- keypad for a number.\n- Read it.')
  })
})

describe('the same question with one thing changed', () => {
  const pump = (n: number) => page(`p${n}`, 'keypad', { prompt: `A pool takes 12 hours with one pump. How many hours does it take with ${n} pumps of the same size?`, sameAs: String(12 / n), form: 'number', mistakes: [{ entry: '12', say: 'That is one pump.' }], whyRight: 'They share it.' })
  const codes = (...pages: PageDoc[]) => craftProblems({ lessons: [{ id: 'l', name: 'Pumps', pages }] }, kinds).filter(({ code }) => code === 'asked-twice').map(({ at }) => at)
  it('may come three times, and is a drill the fourth', () => {
    expect(codes(pump(2), pump(3), pump(4))).toEqual([])
    expect(codes(pump(2), pump(3), pump(4), pump(6))).toEqual(['lessons[0].pages[3]'])
    expect(codes(pump(2), pump(3), page('t', 'text'), pump(4))).toEqual([])
    const word = (id: string, right: string) => page(id, 'choose-one', { prompt: 'Which word fits?', answer: 'a', choices: [{ id: 'a', label: right }, { id: 'b', label: 'shut', hint: 'Read it again.' }], why: 'It fits.' })
    expect(codes(word('a', 'at'), word('b', 'on'), word('c', 'in'), word('d', 'by'))).toEqual([])
    expect(codes(pump(2), { ...pump(2), id: 'again' })).toEqual(['lessons[0].pages[1]'])
  })
})
