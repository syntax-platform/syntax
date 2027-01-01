import { describe, expect, it } from 'vitest'
import type { SiteCourse } from '../courses'
import { arrangeYours, type YourLesson } from './yours'

const NOW = 1_800_000_000_000
const DAY = 86_400_000

function lesson(id: string, subject: string, patch: Partial<YourLesson['course']> = {}): YourLesson {
  const course = { id, name: id, subject, completedLessons: 0, totalLessons: 4, hasOpenedLesson: false, addedAt: NOW - 30 * DAY, lastOpenedAt: null, disabled: false, ...patch } as YourLesson['course']
  return { site: { id, name: id, subject, level: null, lessons: [] } as unknown as SiteCourse, course, origin: 'you', madeWithAi: false, fresh: !course.hasOpenedLesson && NOW - course.addedAt < DAY }
}
const arrange = (lessons: YourLesson[], subject: string | null = null) =>
  arrangeYours({ lessons, filters: { progress: 'all', subject, level: null, origin: null, bundle: null }, query: '', order: 'active', onChoose: () => {} })
const groupsOf = (...given: Parameters<typeof arrange>) => arrange(...given).groups.map(group => [group.title, group.lessons.map(item => item.course.id)])
const started = (ago: number) => ({ hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: NOW - ago })

describe('How the Library is put in order', () => {
  it('is the course you were in, what is new and the others begun, then what is not started, then what is finished', () => {
    expect(groupsOf([
      lesson('done', 'Math', { hasOpenedLesson: true, completedLessons: 4, lastOpenedAt: NOW }),
      lesson('old', 'Math'),
      lesson('before', 'Math', started(2 * DAY)),
      lesson('in', 'Math', started(DAY)),
      lesson('new', 'Science', { addedAt: NOW - 60_000 }),
    ])).toEqual([['Up Next', ['in', 'new', 'before']], ['Not Started', ['old']], ['Finished', ['done']]])
  })

  it('with only one kind has no need to say which', () => {
    expect(groupsOf([lesson('a', 'Math'), lesson('b', 'Math')]).map(([title]) => title)).toEqual(['Your Courses'])
  })

  it('a type keeps the same order, and the course you were in is still known', () => {
    const many = [lesson('m', 'Math', started(DAY)), lesson('s', 'Science'), lesson('t', 'Science', started(3 * DAY))]
    expect(groupsOf(many, 'Science')).toEqual([['Up Next', ['t']], ['Not Started', ['s']]])
    expect(arrange(many, 'Science').lastPlayedId).toBe('m')
  })

  it('a day of making many courses does not hide the one you were in, and loses none', () => {
    const many = [...Array.from({ length: 12 }, (_, i) => lesson(`n${i}`, 'Math', { addedAt: NOW - i * 1000 })), lesson('in', 'Math', started(DAY))]
    const groups = groupsOf(many)
    expect(groups[0]![1]).toEqual(['in', 'n0', 'n1', 'n2'])
    expect(groups.flatMap(([, ids]) => ids)).toHaveLength(many.length)
  })
})
