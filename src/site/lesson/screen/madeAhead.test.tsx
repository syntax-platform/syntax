import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getSiteCourses } from '../../courses'
import { readCourseProgress, readLessonDraftFromState } from '../../courses/courseStateStore'
import { installOfficialCourseById } from '../../courses/installCourse'
import { CourseRemakePage } from '../../pages/CourseRemakePage'
import { Behind } from '../../shell/behind'

const ID = 'sample-boolean-circuits'

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

it('a lesson that stands ready is not opened, hears no key and spends no time until it is seen', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  installOfficialCourseById(ID)
  const course = getSiteCourses().courses.find(item => item.id === ID)!
  const lesson = course.lessons[0]!.id
  const drawn = (behind: boolean) => <Behind value={behind}><CourseRemakePage courseId={ID} lessonId={lesson} course={course} onNavigate={() => {}} onBack={() => {}} /></Behind>
  const seen = render(drawn(true))
  await act(async () => {})
  expect(seen.getByTestId('page-lesson-remake')).toBeTruthy()
  vi.advanceTimersByTime(600_000)
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })
  window.dispatchEvent(new Event('pagehide'))
  expect(readLessonDraftFromState(ID, lesson)).toBeUndefined()
  expect(readCourseProgress(ID).lastOpenedLessonId ?? null).toBeNull()

  seen.rerender(drawn(false))
  await act(async () => {})
  expect(readCourseProgress(ID).lastOpenedLessonId).toBe(lesson)
  vi.advanceTimersByTime(3000)
  window.dispatchEvent(new Event('pagehide'))
  expect(readLessonDraftFromState(ID, lesson)).toMatchObject({ spent: 3000 })
})
