import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '../courses'
import { arrangeYours, type YourLesson } from './yours'

const NOW = 1_800_000_000_000
const DAY = 86_400_000

function lesson(id: string, subject: string, patch: Partial<YourLesson['course']> = {}): YourLesson {
  const course = { id, name: id, subject, completedLessons: 0, totalLessons: 4, hasOpenedLesson: false, addedAt: NOW - 30 * DAY, lastOpenedAt: null, disabled: false, ...patch } as YourLesson['course']
  return { site: { id, name: id, subject, level: null, lessons: [] } as unknown as SiteCourse, course, origin: 'you', madeWithAi: false, fresh: !course.hasOpenedLesson && NOW - course.addedAt < DAY }
}
const arrange = (lessons: YourLesson[]) =>
  arrangeYours({ lessons, filters: { progress: 'all', subject: null, level: null, origin: null, bundle: null }, query: '', order: 'active', now: NOW, onChoose: () => {} }).groups
    .map(group => [group.title, group.lessons.map(item => item.course.id)])
const started = (ago: number) => ({ hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: NOW - ago })

describe('How the Library is put in order', () => {
  it('a few courses are one list, with what is new first and then what you were in', () => {
    expect(arrange([lesson('old', 'Math'), lesson('in', 'Math', started(DAY)), lesson('new', 'Science', { addedAt: NOW - 60_000 })]))
      .toEqual([['Your Courses', ['new', 'in', 'old']]])
  })

  it('many are Recent and then their types, in the same order every day, with types of one course together', () => {
    const many = [
      ...Array.from({ length: 4 }, (_, i) => lesson(`s${i}`, 'Science')),
      ...Array.from({ length: 4 }, (_, i) => lesson(`m${i}`, 'Math')),
      lesson('h', 'History'),
      lesson('in', 'Math', started(DAY)),
    ]
    const groups = arrange(many)
    expect(groups.map(([title]) => title)).toEqual(['Recent', 'Math', 'Science', 'More'])
    expect(groups[0]![1]).toEqual(['in'])
    expect(groups.flatMap(([, ids]) => ids)).toHaveLength(many.length)
  })

  it('a day of making many courses does not hide the one you were in', () => {
    const many = [...Array.from({ length: 12 }, (_, i) => lesson(`n${i}`, 'Math', { addedAt: NOW - i * 1000 })), lesson('in', 'Math', started(DAY))]
    const [, recent] = arrange(many)[0]!
    expect(recent).toHaveLength(4)
    expect(recent).toContain('in')
  })
})
