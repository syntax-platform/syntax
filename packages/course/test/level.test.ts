import { describe, expect, it } from 'vitest'
import { applyOp, besideCourse, checkCourse, newCourse, withLevel, type CourseDoc } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const lessonTypes = courseLessonTypes()
const course: CourseDoc = { ...newCourse('slopes', 'Slopes'), level: 'high-school', lessons: [{ id: 'one', name: 'One', pages: [{ id: 'a', kind: 'text', input: { body: 'A slope.' } }] }] }

describe('the level of a course', () => {
  it('is part of the course, from a short list', () => {
    expect(checkCourse(course, lessonTypes)).toMatchObject({ ok: true, course: { level: 'high-school' } })
    expect(checkCourse({ ...course, level: 'grade-9' }, lessonTypes).ok).toBe(false)
  })

  it('travels beside the course, so a Syntax from before levels still opens it', () => {
    const sent = besideCourse(course)
    expect(sent.course).not.toHaveProperty('level')
    expect(withLevel(sent.course, sent.level)).toEqual(course)
    expect(withLevel(sent.course, undefined)).toEqual(sent.course)
    // One from a newer Syntax is left out, and the course opens.
    expect(checkCourse(withLevel(sent.course, 'kindergarten'), lessonTypes).ok).toBe(true)
  })

  it('can be changed and cleared, and is kept when an older Syntax replaces the course', () => {
    const run = (op: string, args: object) => { const done = applyOp(course, { op, args }, lessonTypes); if (!done.ok) throw new Error(JSON.stringify(done)); return done }
    const set = run('course.set', { level: 'university' })
    expect(set.course.level).toBe('university')
    expect(set.undo).toEqual({ op: 'course.set', args: { level: 'high-school' } })
    expect(run('course.set', { level: null }).course).not.toHaveProperty('level')
    expect(run('course.replace', { course: { ...besideCourse(course).course, name: 'Steeper' } }).course).toMatchObject({ name: 'Steeper', level: 'high-school' })
  })
})
