import { newCourse } from '@syntax-platform/course'
import { expect, it } from 'vitest'
import { siteLessonTypes } from '../course/lessonTypes'
import { readCourse } from './courseFile'

const file = (body: string) => ({ ...newCourse('a-file', 'A File'), lessons: [{ id: 'one', name: 'One', pages: [{ id: 'read', kind: 'text', input: { body } }] }] })

it('makes a passage of a long text page in a file, says so, and leaves a short one', () => {
  const long = readCourse(file('This sentence is one of a great many here. '.repeat(40)))
  expect(long.ok && [long.course.doc.lessons[0]!.pages![0]!.kind, long.course.changed]).toEqual(['passage', 'One long text is now read in short pages.'])
  const short = readCourse(file('This sentence is short.'))
  expect(short.ok && [short.course.doc.lessons[0]!.pages![0]!.kind, short.course.changed]).toEqual(['text', ''])
})

it('adds a course with a passage or a long answer', () => {
  const pages = [
    { id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'a'.repeat(121) }, { id: 'b', label: 'No.' }], answer: 'a' } },
    { id: 'p', kind: 'passage', input: { text: 'A short tale.' } },
  ]
  expect(readCourse({ ...file(''), lessons: [{ id: 'one', name: 'One', pages }] }).ok).toBe(true)
})

// Lesson types an AI is not offered, and the halves of two it is (their examples use them). A file a person saved still opens.
it.each(['choose-many', 'take-hold', 'choose-points', 'move-shape', 'change-and-see', 'solve-clues', 'fill-gaps', 'plot', 'logic-gates', 'drive-rover', 'maths-simulation', 'science-simulation'])('adds a course with a %s page', kind => {
  const page = { id: 'q', kind, input: siteLessonTypes.get(kind)!.example }
  expect(readCourse({ ...file(''), lessons: [{ id: 'one', name: 'One', pages: [page] }] })).toMatchObject({ ok: true })
})
