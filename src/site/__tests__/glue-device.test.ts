import { afterEach, expect, it, vi } from 'vitest'
import { getSiteCourses, saveCourse, markCourseLessonFinished, readCourseProgress, SAVED_COURSES_KEY, COURSE_STATE_STORAGE_KEY } from '../courses'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

it('keeps unreadable courses aside and lets Add work again', () => {
  localStorage.setItem(SAVED_COURSES_KEY, '{')
  expect(saveCourse({ id: 'rain', name: 'Rain' }).ok).toBe(true)
  expect(localStorage.getItem(SAVED_COURSES_KEY + '.unreadable')).toBe('{')
})

it('keeps every unreadable list, not only the latest', () => {
  for (const raw of ['{', '[']) {
    localStorage.setItem(SAVED_COURSES_KEY, raw)
    getSiteCourses()
  }
  expect(localStorage.getItem(SAVED_COURSES_KEY + '.unreadable')).toBe('{')
  expect(localStorage.getItem(SAVED_COURSES_KEY + '.unreadable.2')).toBe('[')
})

it('leaves an unreadable list where it is when there is no room to keep a copy', () => {
  localStorage.setItem(SAVED_COURSES_KEY, '{')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('full') })
  expect(saveCourse({ id: 'rain', name: 'Rain' }).ok).toBe(false)
  expect(localStorage.getItem(SAVED_COURSES_KEY)).toBe('{')
})

it('keeps unreadable progress aside and saves the finish', () => {
  localStorage.setItem(COURSE_STATE_STORAGE_KEY, '{')
  markCourseLessonFinished('rain', 'start', 1)
  expect(localStorage.getItem(COURSE_STATE_STORAGE_KEY + '.unreadable')).toBe('{')
  expect(readCourseProgress('rain').completedLessonIds).toEqual(['start'])
})

it('keeps a damaged course from taking down the rest of the Library', () => {
  const saved = saveCourse({ id: 'rain', name: 'Rain' })
  if (!saved.ok) throw Error(saved.error)
  const broken = { ...saved.record, id: 'snow', doc: { lessons: null } }
  localStorage.setItem(SAVED_COURSES_KEY, JSON.stringify([broken, saved.record]))
  expect(getSiteCourses().courses.map(item => item.id)).toEqual(['rain'])
  saveCourse({ id: 'ice', name: 'Ice' })
  expect(JSON.parse(localStorage.getItem(SAVED_COURSES_KEY)!)).toContainEqual(broken)
})
