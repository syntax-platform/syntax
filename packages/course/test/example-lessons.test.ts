import { describe, expect, it } from 'vitest'
import { checkCourse, withPicturesLike, type CourseDoc, type LessonDoc } from '../src/index.js'
import { craftProblems } from '../src/craft.js'
import { EXAMPLE_LESSONS, PLAIN_MATHS } from '../src/example-lessons.js'
import { courseKinds } from '../src/parts/index.js'
import { workCourse } from '../src/work/index.js'
import { onlyPoints, repliesIn } from '../src/certain.js'
import { asSent, checkPlan, lessonProblems, planKept, SUBJECT_KEYS, tidyPages, type Teaching } from '../src/plan.js'

const kinds = courseKinds()

const SHOWN = [...[...SUBJECT_KEYS, 'puzzles' as const].map(way => ({ way, from: 'every tool', example: EXAMPLE_LESSONS[way] })), { way: 'maths' as const, from: 'tools that cannot draw', example: PLAIN_MATHS }]
describe.each(SHOWN)('the whole lesson shown for $way to $from', ({ way, example: { name, pages } }) => {
  const subject: Teaching = way === 'puzzles' ? 'maths' : way
  const topic = way === 'puzzles' ? 'logic puzzles' : way
  const planned = checkPlan({ subject, topic, learner: 'a beginner', name: `Try ${topic}`, goal: 'Do what this one lesson is about, alone.', lessons: [{ name, can: 'do it', asks: 'Why is it so?', teach: 'it', words: [], trap: 'it' }] })
  if (!planned.ok) throw new Error(planned.problems[0]!.message)
  const lesson = { id: planned.plan.lessons[0]!.id, name, pages: tidyPages((withPicturesLike(pages) as { pages: typeof pages }).pages.map(page => ({ ...page, input: asSent(page.kind, page.input) }))) } as LessonDoc
  const course = { schemaVersion: 1, kind: 'course', id: 'example', name, description: 'One lesson.', subject: 'Other', lessons: [lesson] } as unknown as CourseDoc

  const worked = workCourse(course)

  it('keeps every rule it is there to show', () => {
    const checked = checkCourse(worked.course, kinds)
    expect(worked.problems).toEqual([])
    expect(checked.ok ? [] : checked.problems).toEqual([])
    expect(checked.ok && craftProblems(checked.course, kinds)).toEqual([])
    expect(lessonProblems(planned.plan, null, lesson)).toEqual([])
  })

  it('says what went wrong in every reply before it asks anything', () => {
    expect(lesson.pages.flatMap(repliesIn).filter(([, said]) => onlyPoints(said))).toEqual([])
  })

  it('leaves the answer it stands in short enough to read', () => {
    expect(planKept(planned.plan, 'c1', null, kinds).length).toBeLessThan(16000)
  })
})
