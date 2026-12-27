import { describe, expect, it } from 'vitest'
import { checkCourse, type CourseDoc, type LessonDoc } from '../src/index.js'
import { craftProblems } from '../src/craft.js'
import { EXAMPLE_LESSONS, OPENING_LESSONS, openingLesson } from '../src/example-lessons.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { workCourse } from '../src/work/index.js'
import { onlyPoints, repliesIn } from '../src/certain.js'
import { asSent, checkPlan, lessonProblems, SUBJECT_KEYS, tidyPages, type Teaching } from '../src/plan.js'

const lessonTypes = courseLessonTypes()

describe.each([...SUBJECT_KEYS, 'puzzles'] as const)('the whole lesson shown for %s', way => {
  const { name, pages } = EXAMPLE_LESSONS[way]
  const subject: Teaching = way === 'puzzles' ? 'maths' : way
  const topic = way === 'puzzles' ? 'logic puzzles' : way
  // The name on the text page comes from the plan, in bold.
  const words = pages.flatMap(({ kind, input }) => kind === 'text' ? [...String(input.body).matchAll(/\*\*(.+?)\*\*/g)].map(([, word]) => ({ word: word!, means: 'it' })) : [])
  const planned = checkPlan({ subject, topic, learner: 'a beginner', name: `Try ${topic}`, goal: 'Do what this one lesson is about, alone.', lessons: [{ name, can: 'do it', asks: 'Why is it so?', teach: 'it', words, trap: 'it' }] })
  if (!planned.ok) throw new Error(planned.problems[0]!.message)
  const lesson = { id: planned.plan.lessons[0]!.id, name, pages: tidyPages(pages.map(page => ({ ...page, input: asSent(page.kind, page.input) }))) } as LessonDoc
  const course = { schemaVersion: 1, kind: 'course', id: 'example', name, description: 'One lesson.', subject: 'Other', lessons: [lesson] } as unknown as CourseDoc

  const worked = workCourse(course)

  it('keeps every rule it is there to show', () => {
    const checked = checkCourse(worked.course, lessonTypes)
    expect(worked.problems).toEqual([])
    expect(checked.ok ? [] : checked.problems).toEqual([])
    expect(craftProblems(course, lessonTypes)).toEqual([])
    expect(lessonProblems(planned.plan, { lessons: [{ id: 'before', name: 'Before', pages: [] }] }, lesson)).toEqual([])
  })

  it('says what went wrong in every reply before it asks anything', () => {
    expect(lesson.pages.flatMap(repliesIn).filter(([, said]) => onlyPoints(said))).toEqual([])
  })

})

describe.each([...SUBJECT_KEYS, 'puzzles'] as const)('the opening lesson shown for %s', way => {
  const { name, pages } = way === 'code' ? openingLesson('code', 'Java') : OPENING_LESSONS[way]
  const subject: Teaching = way === 'puzzles' ? 'maths' : way
  const topic = way === 'code' ? 'Java' : way === 'puzzles' ? 'logic puzzles' : way
  const planned = checkPlan({ subject, topic, learner: 'a beginner', name: `Try ${topic}`, goal: 'Do what this one lesson is about, alone.', lessons: [{ name, can: 'do it', asks: 'Why is it so?', teach: 'it', words: [], trap: 'it' }] })
  if (!planned.ok) throw new Error(planned.problems[0]!.message)
  const lesson = { id: planned.plan.lessons[0]!.id, name, pages: tidyPages(pages.map(page => ({ ...page, input: asSent(page.kind, page.input) }))) } as LessonDoc
  const course = { schemaVersion: 1, kind: 'course', id: 'opening', name, description: 'One lesson.', subject: 'Other', lessons: [lesson] } as unknown as CourseDoc

  it('opens with what the subject is, what the course teaches, then a first try', () => {
    expect(pages[0]!.kind).toBe('text')
    expect(pages[1]!.kind).toBe('text')
    expect(pages.length).toBeGreaterThanOrEqual(3)
    const worked = workCourse(course)
    const checked = checkCourse(worked.course, lessonTypes)
    expect(worked.problems).toEqual([])
    expect(checked.ok ? [] : checked.problems).toEqual([])
    expect(craftProblems(course, lessonTypes)).toEqual([])
    expect(lessonProblems(planned.plan, null, lesson)).toEqual([])
  })
})
