// A page somebody saved of a type that ended opens as one that stays, with its question and its answer (N186, N240).
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { answerNow, ENDED, GONE, turnEnded } from '../src/ended.js'
import { checkCourse, LESSON_TYPES, LessonEngine, upgradeCourse, type CourseDoc, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'
import gonePages from './gone-pages.json' with { type: 'json' }

const all = courseLessonTypes()
const folder = new URL('../../../courses/', import.meta.url)
const saved = readdirSync(folder).filter(file => file.endsWith('.syntax')).flatMap(file => (JSON.parse(readFileSync(new URL(file, folder), 'utf8')) as CourseDoc).lessons.flatMap(({ pages }) => pages))
const ended = (pages: PageDoc[]) => pages.filter(({ kind }) => (ENDED as readonly string[]).includes(kind))
const problems = (page: PageDoc) => { const checked = checkCourse({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [page] }] }, all); return checked.ok ? [] : checked.problems.map(({ at, message }) => `${at}: ${message}`) }
/** Pages of the four types whose code is gone, as they were written and checked while it was there. */
const gone = gonePages as PageDoc[]
const example = (kind: string): PageDoc => gone.find(({ id }) => id === kind) ?? ({ id: kind, kind, input: structuredClone(all.get(kind)!.example) })
const rightOf = (page: PageDoc) => { const { choices, answer } = page.input as { choices: { id: string; label: string }[]; answer: string }; return choices.find(({ id }) => id === answer)!.label }

describe('a page of a type that ended', () => {
  it('has a way to go for every one of them', () => {
    expect(ENDED.filter(kind => !GONE.includes(kind))).toEqual(Object.entries(LESSON_TYPES).flatMap(([kind, line]) => ('ended' in line ? [kind] : [])).sort())
  })

  it.each([...ENDED])('opens as a type that stays: %s', kind => {
    const page = turnEnded(example(kind))
    expect(LESSON_TYPES[page.kind as keyof typeof LESSON_TYPES]).toHaveProperty('offered')
    expect(page.id).toBe(kind)
    expect(problems(page)).toEqual([])
  })

  it('keeps the answer that was right', () => {
    const asked = Object.fromEntries(ENDED.map(kind => [kind, turnEnded(example(kind))]))
    expect(Object.fromEntries(Object.entries(asked).map(([kind, page]) => [kind, page.kind]))).toEqual({
      'build-from-tiles': 'choose-one', 'change-and-see': 'text', 'choose-many': 'choose-one', 'choose-points': 'choose-one', 'fill-gaps': 'choose-one',
      'match-pairs': 'choose-one', 'move-shape': 'choose-one', 'read-code': 'text', 'solve-clues': 'put-in-order', 'take-hold': 'choose-one',
    })
    expect(rightOf(asked['build-from-tiles']!)).toBe('$3(x + 4) = {3} x + {12}$')
    expect(rightOf(asked['choose-many']!)).toBe('2, 4')
    expect(rightOf(asked['choose-points']!)).toBe('(−3, 2)\n(−1, −3)\n(−2, −1)')
    expect(rightOf(asked['fill-gaps']!)).toBe('`println`, `;`')
    expect(rightOf(asked['match-pairs']!)).toBe('1/2')
    expect(rightOf(asked['move-shape']!)).toBe('Turn 180° against the clock')
    expect((asked['solve-clues']!.input as { items: { label: string }[] }).items.map(({ label }) => label)).toEqual(['Magnesium', 'Zinc', 'Iron', 'Copper'])
    expect(rightOf(asked['take-hold']!)).toBe('Right angle: 90°')
  })

  it('turns every one in our own courses into a question, not into words to read', () => {
    const pages = ended(saved).map(turnEnded)
    expect(pages.flatMap(problems)).toEqual([])
    expect(pages.filter(({ kind }) => kind === 'text').map(({ id }) => id)).toEqual(ended(saved).filter(({ kind }) => kind === 'read-code').map(({ id }) => id))
  })

  it('keeps a program with its notes in place, also one too long for a picture', () => {
    const old = example('read-code'), { code, notes } = old.input as { code: string; notes: object[] }
    expect(turnEnded(old).before).toEqual([{ figure: { type: 'code', language: 'javascript', code, notes } }])
    const long = turnEnded({ ...old, input: { ...(old.input as object), code: `${code}\n${'// more\n'.repeat(150)}` } })
    expect(long.before).toHaveLength(2)
    expect(long.input).toMatchObject({ body: expect.stringContaining('`let total = 0`: This keeps the running total.') })
    expect(problems(long)).toEqual([])
  })

  it('asks every drawing that was pulled or tapped, with the picture to try and what the author said of a slip', () => {
    const asked = Object.fromEntries(gone.filter(({ kind }) => kind === 'take-hold').map(old => [old.id, turnEnded(old)]))
    for (const [id, page] of Object.entries(asked)) {
      expect([id, page.kind, problems(page)]).toEqual([id, 'choose-one', []])
      expect(page.before).toMatchObject([{ figure: { type: 'drawing' } }])
      const { choices, answer } = page.input as { choices: { id: string; hint?: string }[]; answer: string }
      for (const choice of choices) expect(!!choice.hint, `${id} ${choice.id}`).toBe(choice.id !== answer)
    }
    expect(Object.fromEntries(Object.entries(asked).map(([id, page]) => [id, rightOf(page)]))).toEqual({
      'take-hold': 'Right angle: 90°', 'w-beam': 'The 2 kg weight: 6', 'w-arrows': 'Across: 5\nUp: 4', 'w-panes': '6 of 8', 'b-thread': 'Where the thread holds it: 4',
      'x-binary': 'On: 4, 1', 'x-peas': '1, 2, 3', bill: '3', scale: 'Lake Gym: 5 of 10\nHill Gym: 5 of 5',
    })
  })

  it('is turned wherever a saved course is opened, when its type is gone, and only then', () => {
    const open = (pages: PageDoc[]) => upgradeCourse({ schemaVersion: 1, kind: 'course', lessons: [{ id: 'l', name: 'L', pages }] })
    const { input, notes } = open(gone)
    const pages = (input as CourseDoc).lessons[0]!.pages
    expect(notes).toHaveLength(gone.length)
    expect(pages.filter(({ kind }) => (GONE as readonly string[]).includes(kind) || kind === 'text')).toEqual([])
    expect(open(pages)).toMatchObject({ notes: [], input: { lessons: [{ pages }] } })
    const stays = ENDED.filter(kind => !GONE.includes(kind)).map(example)
    expect(open(stays)).toMatchObject({ notes: [], input: { lessons: [{ pages: stays }] } })
  })

  it('can be answered, and an answer of its old type is known as one', () => {
    const then: Record<string, unknown> = { 'choose-points': ['-3,2', '-1,-3', '-2,-1'], 'move-shape': ['1:180'], 'solve-clues': ['Magnesium', 'Zinc', 'Iron', 'Copper'], 'take-hold': { a: 90 } }
    for (const kind of GONE) {
      const page = turnEnded(example(kind)), value = answerNow(page, then[kind])
      const engine = new LessonEngine([page], all)
      engine.send({ type: 'answer', value })
      expect([kind, engine.send({ type: 'check' }).phase]).toEqual([kind, 'right'])
      expect(answerNow(page, value)).toBeUndefined()
    }
  })

  it('leaves every other page alone, and one that cannot be read', () => {
    for (const page of saved.filter(({ kind }) => !(ENDED as readonly string[]).includes(kind))) expect(turnEnded(page)).toBe(page)
    const broken = { id: 'a', kind: 'match-pairs', input: {} } as PageDoc
    expect(turnEnded(broken)).toBe(broken)
  })
})
