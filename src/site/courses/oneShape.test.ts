// One course shape: a course is stored as its course document, and the site's course is worked out from it.
import { describe, expect, it, beforeEach } from 'vitest'
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { getSiteCourses, saveCourse, readSavedCourses, resetSiteExtensionsForTest, SAVED_COURSES_KEY } from './index'
import { installOfficialCourseById } from './installCourse'

const doc: CourseDoc = {
  schemaVersion: SCHEMA_VERSION,
  kind: 'course',
  id: 'tide-tables',
  name: 'Tide Tables',
  description: 'Read the sea like a harbour master.',
  subject: 'Science',
  author: 'Ana',
  colour: 'teal',
  picture: 'waves',
  levelSize: 4,
  lessons: [
    { id: 'high-and-low', name: 'High and Low', pages: [{ id: 'p1', kind: 'text', input: { body: 'Twice a day.' } }] },
    { id: 'springs', name: 'Spring Tides', pages: [] },
  ],
}

describe('one course shape', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  it('stores the document itself and nothing worked out from it', () => {
    const saved = saveCourse({ id: doc.id, name: doc.name, doc })
    expect(saved.ok).toBe(true)
    const [record] = readSavedCourses()
    expect(record!.doc).toEqual(doc)
    expect(record!.lessons).toBeUndefined()
    expect(record!.cover).toBeUndefined()
  })

  it('every field the screens read comes from the document', () => {
    saveCourse({ id: doc.id, name: 'Ignored Name', doc })
    const course = getSiteCourses().courses.find(item => item.id === doc.id)!
    expect(course.name).toBe('Tide Tables')
    expect(course.subject).toBe('Science')
    expect(course.author).toBe('Ana')
    expect(course.quietLine).toBe('Read the sea like a harbour master.')
    expect(course.cover.hue).toBe('teal')
    expect(course.cover.art).toBe('waves')
    expect(course.lessons.map(lesson => lesson.id)).toEqual(['high-and-low', 'springs'])
    expect(course.lessons[0]!.pages).toEqual([{ id: 'p1', kind: 'text', input: { body: 'Twice a day.' } }])
    expect(course.doc).toEqual(doc)
  })

  it('two courses do not wear one icon while another fits, and the one that was there first keeps its own', () => {
    for (const name of ['Trigonometry', 'Trigonometry Again', 'Percent Changes']) saveCourse({ id: name, name, doc: { ...doc, id: name, name, subject: 'Math', picture: undefined } })
    expect(getSiteCourses().courses.map(course => `${course.name}: ${course.cover.art}`).sort()).toEqual(['Percent Changes: percent', 'Trigonometry Again: sine-wave', 'Trigonometry: right-triangle'])
    expect(getSiteCourses().courses[1]).toBe(getSiteCourses().courses[1])
  })

  it("adds Syntax's own course as one record however it is added: it reads the current file", () => {
    expect(installOfficialCourseById('sample-unit-circle')).toBe(true)
    expect(installOfficialCourseById('sample-boolean-circuits')).toBe(true)
    for (const record of readSavedCourses()) expect(record).toMatchObject({ isSample: true, source: 'sample' })
    const courses = getSiteCourses().courses
    expect(courses.map(course => course.isSample)).toEqual([true, true])
  })

  it('a course saved before documents were stored still opens, with its lesson ids', () => {
    localStorage.setItem(
      SAVED_COURSES_KEY,
      JSON.stringify([
        {
          id: 'old-course',
          kind: 'course',
          name: 'Old Course',
          subject: null,
          author: 'Syntax',
          quietLine: 'From before.',
          cover: { hue: 'amber', art: 'dice', description: 'Dice' },
          lessons: [{ id: 'first', name: 'First' }],
          enabled: true,
          installedAt: 5,
          source: 'device',
          isSample: false,
        },
      ]),
    )
    const course = getSiteCourses().courses.find(item => item.id === 'old-course')!
    expect(course.doc.lessons.map(lesson => lesson.id)).toEqual(['first'])
    expect(course.cover.hue).toBe('amber')
    expect(course.quietLine).toBe('From before.')
  })
})
