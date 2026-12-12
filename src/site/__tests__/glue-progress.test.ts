import { afterEach, expect, it } from 'vitest'
import { getSiteCourses, installSiteExtension, markCourseLessonFinished, readCourseProgress, readAllCourseProgress, mergeRemoteCourseProgress, finishedLessonCount, removeSiteExtension } from '../courses'

afterEach(() => localStorage.clear())

it.each(['constructor', '__proto__'])('tracks a course named %s like any other', id => {
  markCourseLessonFinished(id, 'one', 2)
  mergeRemoteCourseProgress({ [id]: { completedLessonIds: ['two'] } })
  expect(readCourseProgress(id).completedLessonIds).toEqual(['one', 'two'])
})

it('keeps the latest lesson with its own date on both devices', () => {
  mergeRemoteCourseProgress({ a: { completedLessonIds: [], lastOpenedAt: 10 } })
  mergeRemoteCourseProgress({ a: { completedLessonIds: [], lastOpenedAt: 5, lastOpenedLessonId: 'old' } })
  expect(readCourseProgress('a').lastOpenedLessonId).toBeNull()
})

it('counts only current lessons across edits, removal, re-add and replay', () => {
  const done = new Set<string>()
  let seed = 41
  const random = (n: number) => (seed = seed * 16807 % 2147483647) % n
  let installed = false
  let ids = ['a', 'b']
  for (let i = 0; i < 500; i++) {
    const action = random(5)
    if (!installed || action === 0) {
      ids = random(2) ? ['a', 'b'] : ['a', 'c']
      installSiteExtension({ id: 'test', name: 'Test', kind: 'course', lessons: ids.map(id => ({ id, name: id })) })
      installed = true
    } else if (action === 1) {
      removeSiteExtension('test')
      installed = false
    } else {
      const id = ids[random(ids.length)]!
      markCourseLessonFinished('test', id, ids.length)
      done.add(id)
    }
    const courses = getSiteCourses({ samples: false }).courses
    expect(courses).toHaveLength(Number(installed))
    expect(new Set(readAllCourseProgress().test?.completedLessonIds)).toEqual(done)
    if (!installed) continue
    const count = ids.filter(id => done.has(id)).length
    expect(finishedLessonCount(courses[0]!)).toBe(count)
    expect(courses[0]!.progress.finishedAt !== null).toBe(count === ids.length)
  }
})
