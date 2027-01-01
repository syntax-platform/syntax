import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '../courses'
import { courseWords } from './sections'
import { arrangeYours, type YourLesson } from './yours'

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
const made = (id: string, ago: number, more: Partial<YourLesson> = {}) => lesson(id, { addedAt: NOW - ago }, more)
const begun = (id: string, ago: number, patch: Partial<YourLesson['course']> = {}) => lesson(id, { hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: NOW - ago, ...patch })
const finished = (id: string, ago: number) => begun(id, ago, { completedLessons: 4, finishedAt: NOW - ago })

const arrange = (lessons: YourLesson[], subject: string | null = null, now = NOW) =>
  arrangeYours({ lessons, filters: { progress: 'all', subject, level: null, origin: null, bundle: null }, query: '', order: 'active', now, onChoose: () => {} })
const sections = (...given: Parameters<typeof arrange>) => arrange(...given).groups.map(group => [group.title, group.lessons.map(item => item.course.id)])
const placeOf = (one: YourLesson, now = NOW) => arrange([one, finished('other', 90 * DAY)], null, now).groups.find(group => group.lessons.includes(one))!.title
const said = (one: YourLesson, now = NOW, section?: string) => courseWords(one, now, section)

describe('Where a course stands in the Library', () => {
  it('is one place for each, in the order of what you would do next', () => {
    expect(sections([
      finished('done', DAY), lesson('old'), begun('long ago', 20 * DAY), made('yesterday', DAY), begun('in', HOUR), made('new', 5 * MINUTE), begun('before', 2 * DAY),
    ])).toEqual([
      ['Just Made', ['new']], ['Continue', ['in', 'before']], ['Recently Made', ['yesterday']], ['Started Earlier', ['long ago']], ['Not Started', ['old']], ['Finished', ['done']],
    ])
  })

  it('is Just Made for an hour, Recently Made for a week of days, and then Not Started', () => {
    expect(placeOf(made('a', 59 * MINUTE))).toBe('Just Made')
    expect(placeOf(made('a', 61 * MINUTE))).toBe('Recently Made')
    expect(placeOf(made('a', 6 * DAY))).toBe('Recently Made')
    expect(placeOf(made('a', 7 * DAY))).toBe('Not Started')
    expect(placeOf(lesson('a', { addedAt: 0 }))).toBe('Not Started')
  })

  it('a time ahead of this clock is now', () => {
    const ahead = made('a', -3 * DAY)
    expect(placeOf(ahead)).toBe('Just Made')
    expect(said(ahead)).toBe('New')
    expect(placeOf(begun('a', -DAY))).toBe('Continue')
  })

  it('leaves Continue after two weeks, but the last one opened stays when nothing else is there', () => {
    expect(sections([begun('a', HOUR), begun('b', 14 * DAY), begun('c', 14 * DAY + MINUTE)])).toEqual([['Continue', ['a', 'b']], ['Started Earlier', ['c']]])
    expect(sections([begun('a', 90 * DAY), begun('b', 60 * DAY)])).toEqual([['Continue', ['b']], ['Started Earlier', ['a']]])
  })

  it('holds three just made and four to continue, and loses none', () => {
    const many = [...Array.from({ length: 10 }, (_, i) => made(`n${i}`, i * 1000)), ...Array.from({ length: 6 }, (_, i) => begun(`b${i}`, (i + 1) * HOUR))]
    const groups = sections(many)
    expect(groups[0]).toEqual(['Just Made', ['n0', 'n1', 'n2']])
    expect(groups[1]).toEqual(['Continue', ['b0', 'b1', 'b2', 'b3']])
    expect(groups[2]![0]).toBe('Recently Made')
    expect(groups.flatMap(([, ids]) => ids).sort()).toEqual(many.map(item => item.course.id).sort())
  })

  it('a finished course with new lessons is something to continue again', () => {
    const grown = { ...begun('grown', 60 * DAY, { completedLessons: 3 }), newLessons: 1 }
    expect(sections([begun('in', HOUR), grown, finished('done', DAY)])[0]).toEqual(['Continue', ['in', 'grown']])
  })

  it('says Added when nothing in the section was made', () => {
    const shared = made('a', 5 * MINUTE, { origin: 'community' })
    const sample = made('b', DAY, { origin: 'syntax' })
    expect(sections([shared, sample]).map(([title]) => title)).toEqual(['Just Added', 'Recently Added'])
    expect(sections([shared, sample, made('c', MINUTE), made('d', DAY)]).map(([title]) => title)).toEqual(['Just Made', 'Recently Made'])
    expect(said(sample)).toBe('Added Yesterday')
  })

  it('puts what is turned off last, never where you would start', () => {
    const off = { ...made('off', MINUTE) }
    off.course.disabled = true
    expect(sections([off, begun('in', HOUR), lesson('old'), finished('done', DAY)]).at(-1)).toEqual(['Finished', ['done', 'off']])
    expect(sections([off, begun('in', HOUR)])).toEqual([['Continue', ['in']], ['Not Started', ['off']]])
  })

  it('needs no heading of its own when there is one section, unless it is Just Made', () => {
    expect(sections([lesson('a'), lesson('b')]).map(([title]) => title)).toEqual(['Your Courses'])
    expect(sections([begun('a', DAY)]).map(([title]) => title)).toEqual(['Your Courses'])
    expect(sections([made('a', MINUTE)]).map(([title]) => title)).toEqual(['Just Made'])
  })

  it('is the same inside one type, and the course you were in is still known', () => {
    const many = [begun('m', DAY), begun('s', 30 * DAY, { subject: 'Science' }), made('t', MINUTE), lesson('u', { subject: 'Science', addedAt: NOW - MINUTE })]
    expect(sections(many, 'Science')).toEqual([['Just Made', ['u']], ['Continue', ['s']]])
    expect(arrange(many, 'Science').lastPlayedId).toBe('m')
  })
})

describe('What a row says', () => {
  it('how new a course is, by the days of this clock', () => {
    expect(said(made('a', 5 * MINUTE))).toBe('New')
    // More than three were made in the hour, so this one stands in Recently Made.
    expect(said(made('a', 5 * MINUTE), NOW, 'recent')).toBe('Made Today')
    expect(said(made('a', 2 * HOUR))).toBe('Made Today')
    expect(said(made('a', 2 * DAY))).toBe('Made Tuesday')
    expect(said(made('a', 7 * DAY))).toBeNull()
    const midnight = new Date(2026, 11, 17).getTime()
    const late = lesson('a', { addedAt: midnight - 2 * HOUR })
    expect(said(late, midnight - MINUTE)).toBe('Made Today')
    expect(said(late, midnight + MINUTE)).toBe('Made Yesterday')
  })

  it('where you are in one you began, and when you finished', () => {
    expect(said(begun('a', DAY))).toBe('Lesson 2 of 4')
    expect(said(begun('a', DAY, { completedLessons: 3 }))).toBe('Last Lesson')
    expect(said({ ...begun('a', DAY), newLessons: 2 })).toBe('2 New Lessons')
    expect(said(finished('a', HOUR))).toBe('Finished Today')
    expect(said(finished('a', DAY))).toBe('Finished Yesterday')
    expect(said(finished('a', 2 * DAY))).toBe('Finished')
    expect(said(begun('a', DAY, { disabled: true }))).toBe('Turned Off')
  })
})
