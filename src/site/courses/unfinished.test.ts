import { afterEach, describe, expect, it } from 'vitest'
import { setLabEnabled } from '../core/labs'
import { siteLessonTypes } from '../course/lessonTypes'
import { readBroughtCourse, readCourse } from './courseFile'

const file = (kind: string, input: object) => ({ schemaVersion: 1, kind: 'course', id: 'own', name: 'Own', lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind, input }] }] })
const many = file('choose-many', siteLessonTypes.get('choose-many')!.example as object)
const codeGaps = file('fill-gaps', { prompt: 'Print Hi.', language: 'python', text: '___("Hi")', answers: ['print'], extra: ['say'] })

afterEach(() => { setLabEnabled('unfinishedLessonTypes', false) })

describe('a course file with unfinished lesson types', () => {
  it('is not added while the Lab is off, and says where to turn it on', () => {
    expect(readBroughtCourse(many)).toMatchObject({ ok: false, say: expect.stringMatching(/Choose Many.*Unfinished Lesson Types/) })
    expect(readBroughtCourse(codeGaps)).toMatchObject({ ok: false, say: expect.stringContaining('part of Fill the Gaps') })
  })

  it('is added with the Lab on', () => {
    setLabEnabled('unfinishedLessonTypes', true)
    expect(readBroughtCourse(many)).toMatchObject({ ok: true })
  })

  it('still reads where it is already in Syntax', () => {
    expect(readCourse(many)).toMatchObject({ ok: true })
  })
})
