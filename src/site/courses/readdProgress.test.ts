import { afterEach, expect, it } from 'vitest'
import { getSiteCourses, markCourseLessonFinished, markLeftLibrary } from './index'
import { installOfficialCourseById } from './installCourse'

afterEach(() => localStorage.clear())

it('adding a course again brings back the progress it had', () => {
  const id = 'sample-boolean-circuits'
  const read = () => getSiteCourses().courses.find(course => course.id === id)
  installOfficialCourseById(id)
  markCourseLessonFinished(id, read()!.lessons[0]!.id, 4)
  markLeftLibrary(id)
  expect(read()).toBeUndefined()
  installOfficialCourseById(id)
  expect(read()!.progress.completedLessonIds).toHaveLength(1)
})
