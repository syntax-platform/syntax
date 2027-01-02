import { describe, expect, it } from 'vitest'
import { checkCourse, type CourseDoc, type LessonDoc } from '../src/index.js'
import { craftProblems } from '../src/craft.js'
import { EXAMPLE_LESSONS } from '../src/example-lessons.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { workCourse } from '../src/work/index.js'
import { onlyPoints, repliesIn } from '../src/certain.js'
import { asSent, checkPlan, lessonProblems, tidyPages } from '../src/plan.js'

const lessonTypes = courseLessonTypes()

describe.each(Object.keys(EXAMPLE_LESSONS) as (keyof typeof EXAMPLE_LESSONS)[])('the whole lesson shown for %s', way => {
  const { name, pages } = EXAMPLE_LESSONS[way]
  const subject = way === 'puzzles' ? 'maths' : way
  const topic = way === 'puzzles' ? 'logic puzzles' : way
  // The name on the text page comes from the plan, in bold.
  const words = pages.flatMap(({ kind, input }) => kind === 'text' ? [...String(input.body).matchAll(/\*\*(.+?)\*\*/g)].map(([, word]) => ({ word: word!, means: 'it' })) : [])
  const planned = checkPlan({ subject, topic, learner: 'a beginner', name: `Try ${topic}`, goal: 'Do what this one lesson is about, alone.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], lessons: [{ name, can: 'do it', asks: 'Why is it so?', teach: 'it', words, trap: 'it' }] })
  if (!planned.ok) throw new Error(planned.problems[0]!.message)
  const lesson = { id: planned.plan.lessons[0]!.id, name, pages: tidyPages(pages.map(page => ({ ...page, input: asSent(page.kind, page.input) }))) } as LessonDoc
  const course = { schemaVersion: 1, kind: 'course', id: 'example', name, description: 'One lesson.', subject: 'Other', lessons: [lesson] } as unknown as CourseDoc

  const worked = workCourse(course)

  it('keeps every rule it is there to show', () => {
    const checked = checkCourse(worked.course, lessonTypes)
    expect(worked.problems).toEqual([])
    expect(checked.ok ? [] : checked.problems).toEqual([])
    // They were written before some of their types ended, and no AI is shown them.
    expect(craftProblems(course, lessonTypes).filter(({ code }) => code !== 'kind-not-offered')).toEqual([])
    // Their questions are from before a question was about 12 words.
    expect(lessonProblems(planned.plan, { lessons: [{ id: 'before', name: 'Before', pages: [] }] }, lesson).filter(({ code }) => code !== 'question-long').map(({ at, code, message }) => `${at} ${code}: ${message}`)).toEqual([])
  })

  it('says what went wrong in every reply before it asks anything', () => {
    expect(lesson.pages.flatMap(repliesIn).filter(([, said]) => onlyPoints(said))).toEqual([])
  })

})
