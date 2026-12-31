import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, craftProblemsAdded, gateOf, lessonTypeInShort, LESSON_TYPES, OFFERED, offeredOf, readLessonType, typesFor, TYPE_SUBJECTS, type CourseDoc, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const all = courseLessonTypes()
const offers = offeredOf(all)
const page = (id: string, kind: string, input: unknown = all.get(kind)!.example) => ({ id, kind, input }) as PageDoc
const course = (...pages: PageDoc[]) => ({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'Bulbs', pages }] }) as unknown as CourseDoc
const refused = (...pages: PageDoc[]) => craftProblems(course(...pages), all, offers).filter(({ code }) => code === 'kind-not-offered')

const codeGaps = () => page('g', 'fill-gaps')
const slid = () => page('s', 'plot')

describe('the one list of lesson types', () => {
  it('has a line for every lesson type, and none for one that is not there', () => {
    expect(Object.keys(LESSON_TYPES).sort()).toEqual(all.names().sort())
  })

  it('offers only what is finished, and says what to use in place of the rest', () => {
    for (const [kind, line] of Object.entries(LESSON_TYPES)) {
      if ('offered' in line) continue
      expect(OFFERED, kind).not.toContain(kind)
      expect(line.instead, kind).toBeTruthy()
      const [first] = refused(page('a', kind, all.get(kind)!.example))
      expect(first, kind).toMatchObject({ message: `New pages are not made as ${kind}.`, fix: `Use ${line.instead} instead.` })
    }
  })

  it('says for each subject only what is finished, each in a few words', () => {
    for (const subject of TYPE_SUBJECTS) {
      const types = Object.entries(typesFor(subject))
      expect(types.length, subject).toBeGreaterThan(5)
      for (const [kind, what] of types) {
        expect(OFFERED, `${subject}: ${kind}`).toContain(kind)
        expect(what.length, `${subject}: ${kind}`).toBeLessThanOrEqual(70)
      }
    }
    expect(Object.keys(typesFor('maths'))).not.toContain('logic-gates')
    const served = new Set(TYPE_SUBJECTS.flatMap(subject => Object.keys(typesFor(subject))))
    expect(OFFERED.filter(kind => !served.has(kind))).toEqual([])
  })

  it('refuses the unfinished half of a lesson type, and takes the other', () => {
    expect(refused(codeGaps())).toMatchObject([{ message: 'New pages are not made as fill-gaps with a "language".', fix: 'Use run-code or write-code instead.' }])
    expect(refused(slid())).toMatchObject([{ message: 'New pages are not made as plot with "sliders".', fix: 'Use draggable "points" instead.' }])
    for (const kind of ['fill-gaps', 'plot']) {
      const told = offers.get(kind)!
      const made = page('a', kind, told.authoring!.example)
      expect(gateOf(made), kind).toBeUndefined()
      expect(checkCourse(course(made), all), kind).toMatchObject({ ok: true })
      expect(craftProblems(course(made), all, offers), kind).toEqual([])
    }
  })

  it('never tells an AI of the unfinished half', () => {
    const told = JSON.stringify([lessonTypeInShort(offers, 'fill-gaps'), readLessonType(offers, 'fill-gaps')])
    expect(told).not.toMatch(/language|line of code/)
    expect(lessonTypeInShort(offers, 'plot')!.fields).not.toContain('sliders')
    expect(readLessonType(offers, 'plot')!.advice.join(' ')).not.toMatch(/slider/i)
  })

  it('leaves an old page alone, and refuses turning it into another unfinished one', () => {
    const old = course(page('a', 'change-and-see'), codeGaps())
    expect(craftProblemsAdded(old, structuredClone(old), all, offers).filter(({ code }) => code === 'kind-not-offered')).toEqual([])
    expect(craftProblemsAdded(old, course(page('a', 'solve-clues'), codeGaps()), all, offers).map(({ code }) => code)).toContain('kind-not-offered')
  })
})
