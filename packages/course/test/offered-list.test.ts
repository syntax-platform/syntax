import { describe, expect, it } from 'vitest'
import { checkCourse, craftProblems, craftProblemsAdded, gateOf, GRADES, lessonTypeInShort, LESSON_TYPES, LEVELS, OFFERED, offeredOf, readLessonType, SUBJECTS, typesFor, TYPE_SUBJECTS, type CourseDoc, type Level, type PageDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const all = courseLessonTypes()
const offers = offeredOf(all)
const page = (id: string, kind: string, input: unknown = all.get(kind)!.example) => ({ id, kind, input }) as PageDoc
const course = (...pages: PageDoc[]) => ({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'Bulbs', pages }] }) as unknown as CourseDoc
const refused = (...pages: PageDoc[]) => craftProblems(course(...pages), all, offers).filter(({ code }) => code === 'kind-not-offered')

const slid = () => page('s', 'plot')

describe('the one list of lesson types', () => {
  it('has a line for every lesson type, and none for one that is not there', () => {
    expect(Object.keys(LESSON_TYPES).sort()).toEqual(all.names().sort())
  })

  it('says of every lesson type which subject it stands under, its topic, and who it is for', () => {
    for (const [kind, { subject, topic, levels }] of Object.entries(LESSON_TYPES)) {
      expect(['core', ...Object.keys(SUBJECTS)], kind).toContain(subject)
      expect(topic, kind).toMatch(/^[A-Z]/)
      expect(Object.keys(levels).length, kind).toBeGreaterThan(0)
      for (const [level, grades] of Object.entries(levels) as [Level, readonly number[]][]) {
        const known: readonly number[] = GRADES[level as keyof typeof GRADES] ?? []
        expect(LEVELS, kind).toContain(level)
        expect(grades.length > 0, `${kind}: ${level}`).toBe(known.length > 0)
        expect(grades.filter(grade => !known.includes(grade)), `${kind}: ${level}`).toEqual([])
      }
    }
  })

  it('gives a type that stands under one subject to that subject, and a core one to all of them', () => {
    for (const [kind, line] of Object.entries(LESSON_TYPES)) if ('for' in line) expect(Object.keys(line.for), kind).toContain(line.subject === 'core' ? 'any' : line.subject)
  })

  it('never offers a type that is passed by dragging, tapping or trying, and no words for an AI name one', () => {
    const ended = Object.entries(LESSON_TYPES).flatMap(([kind, line]) => ('ended' in line ? [kind] : []))
    expect(ended.sort()).toEqual(['build-from-tiles', 'change-and-see', 'choose-many', 'choose-points', 'fill-gaps', 'match-pairs', 'move-shape', 'read-code', 'solve-clues', 'take-hold'])
    const told = JSON.stringify(offers.list().map(({ kind }) => readLessonType(offers, kind)))
    expect(ended.filter(kind => told.includes(kind))).toEqual([])
    for (const kind of ended) expect(checkCourse(course(page('a', kind)), all), kind).toMatchObject({ ok: true })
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
    expect(Object.keys(typesFor('history'))).toEqual(['keypad', 'put-in-order', 'choose-one', 'introduction', 'text', 'passage'])
    const served = new Set(TYPE_SUBJECTS.flatMap(subject => Object.keys(typesFor(subject))))
    expect(OFFERED.filter(kind => !served.has(kind))).toEqual([])
  })

  it('refuses the unfinished half of a lesson type, and takes the other', () => {
    expect(refused(slid())).toMatchObject([{ message: 'New pages are not made as plot with "sliders".', fix: 'Use draggable "points" instead.' }])
    const made = { ...page('a', 'plot', offers.get('plot')!.authoring!.example), say: 'Your turn now.' }
    expect(gateOf(made)).toBeUndefined()
    expect(checkCourse(course(made), all)).toMatchObject({ ok: true })
    expect(craftProblems(course(made), all, offers)).toEqual([])
  })

  it('never tells an AI of the unfinished half', () => {
    expect(lessonTypeInShort(offers, 'plot')!.fields).not.toContain('sliders')
    expect(readLessonType(offers, 'plot')!.advice.join(' ')).not.toMatch(/slider/i)
  })

  it('leaves an old page alone, and refuses turning it into another unfinished one', () => {
    const old = course(page('a', 'change-and-see'), slid())
    expect(craftProblemsAdded(old, structuredClone(old), all, offers).filter(({ code }) => code === 'kind-not-offered')).toEqual([])
    expect(craftProblemsAdded(old, course(page('a', 'solve-clues'), slid()), all, offers).map(({ code }) => code)).toContain('kind-not-offered')
  })
})
