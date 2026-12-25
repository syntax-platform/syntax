import { newCourse } from '@syntax-platform/course'
import { expect, it } from 'vitest'
import { readAddedCourse, readCourse } from './courseFile'

const file = (...pages: object[]) => ({ ...newCourse('a-file', 'A File'), lessons: [{ id: 'one', name: 'One', pages }] })
const text = (body: string) => ({ id: 'read', kind: 'text', input: { body } })
const question = (label: string) => ({ id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label }, { id: 'b', label: 'No.' }], answer: 'a' } })

it('leaves a long text page in a file as it was written', () => {
  const long = readAddedCourse(file(text('This sentence is one of a great many here. '.repeat(25))))
  expect(long.ok && long.course.doc.lessons[0]!.pages![0]!.kind).toBe('text')
})

it('does not add a course the server would refuse to save', () => {
  const pages = [question('a'.repeat(121)), { id: 'p', kind: 'passage', input: { text: 'A short tale.' } }]
  for (const page of pages) {
    expect(readCourse(file(page)).ok).toBe(true)
    expect(readAddedCourse(file(page)).ok).toBe(false)
  }
  expect(readAddedCourse(file(question('a'.repeat(120)))).ok).toBe(true)
})
