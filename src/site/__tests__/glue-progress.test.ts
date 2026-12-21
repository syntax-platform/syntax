import { afterEach, expect, it, vi } from 'vitest'
import { COURSE_STATE_STORAGE_KEY, deleteCourseProgress, LESSON_DRAFTS, mergeAccountState, readUnifiedCourseState } from '../courses'
import { getSiteCourses, installSiteExtension, markCourseLessonFinished, readCourseProgress, readAllCourseProgress, finishedLessonCount, removeSiteExtension } from '../courses'

afterEach(() => localStorage.clear())

it('deletes only the selected course and its answers', () => {
  markCourseLessonFinished('one', 'a', 2)
  localStorage.setItem(LESSON_DRAFTS, JSON.stringify({ 'one/a': {}, 'one/b': {}, 'one-more/a': {} }))
  expect(deleteCourseProgress('one')).toBe(true)
  expect(readCourseProgress('one').completedLessonIds).toEqual([])
  expect({ ...readUnifiedCourseState().lessonDrafts }).toEqual({ 'one-more/a': {} })
  expect(localStorage.getItem(LESSON_DRAFTS)).toBeNull()
})

it('keeps answers and progress, older copies included, if the change cannot be saved', () => {
  markCourseLessonFinished('one', 'a', 2)
  const drafts = JSON.stringify({ 'one/a': {}, 'other/b': {} })
  localStorage.setItem(LESSON_DRAFTS, drafts)
  const write = Storage.prototype.setItem
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, value) {
    if (k === COURSE_STATE_STORAGE_KEY) throw new Error('Full')
    write.call(this, k, value)
  })
  try {
    expect(deleteCourseProgress('one')).toBe(false)
    expect(localStorage.getItem(LESSON_DRAFTS)).toBe(drafts)
    expect(readCourseProgress('one').completedLessonIds).toEqual(['a'])
  } finally {
    spy.mockRestore()
  }
})

it.each(['constructor', '__proto__'])('tracks a course named %s like any other', id => {
  markCourseLessonFinished(id, 'one', 2)
  mergeAccountState({ progress: { [id]: { completedLessonIds: ['two'] } } })
  expect(readCourseProgress(id).completedLessonIds).toEqual(['one', 'two'])
})

it('keeps the latest lesson with its own date on both devices', () => {
  mergeAccountState({ progress: { a: { completedLessonIds: [], lastOpenedAt: 10 } } })
  mergeAccountState({ progress: { a: { completedLessonIds: [], lastOpenedAt: 5, lastOpenedLessonId: 'old' } } })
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
    const courses = getSiteCourses().courses
    expect(courses).toHaveLength(Number(installed))
    expect(new Set(readAllCourseProgress().test?.completedLessonIds)).toEqual(done)
    if (!installed) continue
    const count = ids.filter(id => done.has(id)).length
    expect(finishedLessonCount(courses[0]!)).toBe(count)
    expect(courses[0]!.progress.finishedAt !== null).toBe(count === ids.length)
  }
})
