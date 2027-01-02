import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '../courses'
import { courseWords, shelvesOf } from './sections'
import { inSubject, subjectsOf, type YourLesson } from './yours'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/** A Thursday, at three in the afternoon where the test runs. */
const NOW = new Date(2026, 11, 17, 15).getTime()

function lesson(id: string, patch: Partial<YourLesson['course']> = {}, more: Partial<YourLesson> = {}): YourLesson {
  const course = { id, name: id, subject: 'Math', completedLessons: 0, totalLessons: 4, hasOpenedLesson: false, addedAt: NOW - 30 * DAY, lastOpenedAt: null, finishedAt: null, disabled: false, ...patch } as YourLesson['course']
  const lessons = Array.from({ length: course.totalLessons }, (_, at) => ({ id: `${at}`, name: `${at}` }))
  const progress = { completedLessonIds: lessons.slice(0, course.completedLessons).map(item => item.id) }
  return { site: { id, name: id, subject: course.subject, level: null, lessons, progress } as unknown as SiteCourse, course, origin: 'you', madeWithAi: false, newLessons: 0, ...more }
}
const added = (id: string, ago: number, more: Partial<YourLesson> = {}) => lesson(id, { addedAt: NOW - ago }, more)
const begun = (id: string, ago: number, patch: Partial<YourLesson['course']> = {}) => lesson(id, { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: NOW - ago, ...patch })
const finished = (id: string, ago: number) => begun(id, ago, { completedLessons: 4, finishedAt: NOW - ago })
const shelves = (lessons: YourLesson[]) => {
  const { first, near, older, finished: done } = shelvesOf(lessons, NOW)
  return [first?.course.id ?? null, ...[near, older, done].map(shelf => shelf.map(item => item.course.id))]
}
const said = (one: YourLesson, now = NOW) => courseWords(one, now).words

describe('Where a course stands in the Library', () => {
  it('is one place for each: the one you were doing, the few touched lately, and what is shut', () => {
    expect(shelves([
      finished('done', DAY), lesson('old'), begun('long ago', 20 * DAY), added('yesterday', DAY), begun('in', HOUR), added('new', 5 * MINUTE), begun('before', 2 * DAY),
    ])).toEqual(['in', ['new', 'yesterday', 'before'], ['long ago', 'old'], ['done']])
  })

  it('leads with what you were doing, even after something new came', () => {
    expect(shelves([added('new', MINUTE), begun('in', 40 * DAY)])[0]).toBe('in')
    expect(shelves([added('older', DAY), added('new', MINUTE)])).toEqual(['new', ['older'], [], []])
  })

  it('shows five at most, and three after a long time away', () => {
    const many = Array.from({ length: 9 }, (_, i) => begun(`b${i}`, (i + 1) * HOUR))
    expect(shelves(many)).toEqual(['b0', ['b1', 'b2', 'b3', 'b4', 'b5'], ['b6', 'b7', 'b8'], []])
    const away = Array.from({ length: 6 }, (_, i) => begun(`b${i}`, (60 + i) * DAY, { addedAt: NOW - 90 * DAY }))
    expect(shelves(away)).toEqual(['b0', ['b1', 'b2', 'b3'], ['b4', 'b5'], []])
  })

  it('a time ahead of this clock is now', () => {
    expect(shelves([added('ahead', -3 * DAY), begun('in', HOUR)])).toEqual(['in', ['ahead'], [], []])
    expect(said(added('ahead', -3 * DAY))).toBe('Recently Added')
  })

  it('never offers what is turned off, and loses nothing', () => {
    const off = begun('off', MINUTE, { disabled: true })
    expect(shelves([off, begun('in', HOUR)])).toEqual(['in', [], ['off'], []])
    expect(shelves([off])).toEqual([null, [], ['off'], []])
    expect(shelves([finished('done', DAY), finished('later', HOUR)])).toEqual([null, [], [], ['later', 'done']])
  })

  it('has subjects only when there are two, and keeps to the one chosen', () => {
    const both = [lesson('m'), lesson('s', { subject: 'Physics' })]
    expect(subjectsOf([lesson('a'), lesson('b')])).toEqual([])
    expect(subjectsOf(both)).toEqual(['Math', 'Science'])
    expect(inSubject(both, 'Science').map(item => item.course.id)).toEqual(['s'])
  })
})

describe('What a course says under its name', () => {
  it('is never nothing', () => {
    expect(said(added('a', 5 * MINUTE))).toBe('Recently Added')
    expect(said(added('a', 6 * DAY))).toBe('Recently Added')
    expect(said(added('a', 7 * DAY))).toBe('4 Lessons')
    expect(said(lesson('a', { totalLessons: 1 }))).toBe('1 Lesson')
    expect(said(lesson('a', { totalLessons: 0, addedAt: NOW }))).toBe('No Lessons Yet')
    expect(said(begun('a', DAY))).toBe('Lesson 2 of 4')
    expect(said({ ...begun('a', DAY), newLessons: 2 })).toBe('2 New Lessons')
    expect(said(finished('a', HOUR))).toBe('4 Lessons')
    expect(said(begun('a', DAY, { disabled: true }))).toBe('Turned Off')
  })
})
