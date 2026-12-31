import { describe, expect, it } from 'vitest'
import { Course, newCourse } from '../src/doc.js'
import { markTrouble } from '../src/parts/core/text.js'

// Beta 26 saved courses with these. A course already saved must still open.
describe('courses saved by Beta 26', () => {
  it('open with chapters and a lesson order', () => {
    const course = { ...newCourse('c', 'C'), order: 'open', chapters: [{ id: 'a', name: 'A', about: 'About A.', lessons: ['l'] }], lessons: [{ id: 'l', name: 'L', pages: [] }] }
    expect(Course.parse(course)).toMatchObject({ order: 'open', chapters: course.chapters })
  })

  it('keep a real dollar sign and a backtick inside code', () => {
    expect(markTrouble('A ticket is \\$6.')).toBeNull()
    expect(markTrouble('Type `` ` `` to start.')).toBeNull()
  })
})
