import { beforeEach, describe, expect, it } from 'vitest'
import { addLesson, createCourse, CURVES_IN_MOTION, getCourse, lessonPath, listCourses } from '../src/course/courses'

beforeEach(() => localStorage.clear())

describe('courses', () => {
  it('starts with Curves in Motion, the course whose lessons are graphs', () => {
    expect(listCourses().map((course) => course.name)).toEqual(['Curves in Motion'])
    expect(getCourse('curves')?.lessons.map((lesson) => lesson.kind)).toEqual([
      'cm-1',
      'cm-2',
      'cm-3',
      'cm-4',
      'cm-5',
      'cm-6',
      'cm-7',
      'cm-8',
    ])
    expect(lessonPath(CURVES_IN_MOTION)).toBe('/course/curves/cm-1')
  })

  it('a new course is a lesson on this account, and another lesson is the next graph', () => {
    const course = createCourse('Slope')
    expect(getCourse(course.id)?.lessons).toEqual([
      expect.objectContaining({ name: 'Distance over time', kind: 'cm-1' }),
    ])
    expect(listCourses().map((item) => item.id)).toEqual(['curves', course.id])

    const added = addLesson(course.id)
    expect(added).toMatchObject({ name: 'Average speed', kind: 'cm-2' })
    expect(getCourse(course.id)?.lessons).toHaveLength(2)
    expect(addLesson('curves')).toBeNull()
    expect(getCourse('curves')?.lessons).toHaveLength(8)
  })
})
