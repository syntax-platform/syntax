import { describe, expect, it } from 'vitest'
import { checkCourse, type CourseDoc, type LessonDoc } from '../src/index.js'
import { craftProblems } from '../src/craft.js'
import { EXAMPLE_LESSONS } from '../src/example-lessons.js'
import { courseKinds } from '../src/parts/index.js'
import { workCourse } from '../src/work/index.js'
import { checkPlan, lessonProblems, planKept, SUBJECT_KEYS, tidyPages } from '../src/plan.js'

const kinds = courseKinds()

describe.each(SUBJECT_KEYS)('the whole lesson shown for %s', subject => {
  const { name, pages } = EXAMPLE_LESSONS[subject]
  const planned = checkPlan({ subject, topic: subject, learner: 'a beginner', name, goal: 'Do what this one lesson is about, alone.', lessons: [{ name, can: 'do it', teach: 'it', words: [], trap: 'it' }] })
  if (!planned.ok) throw new Error(planned.problems[0]!.message)
  const lesson = { id: planned.plan.lessons[0]!.id, name, pages: tidyPages(pages) } as LessonDoc
  const course = { schemaVersion: 1, kind: 'course', id: 'example', name, description: 'One lesson.', subject: 'Other', lessons: [lesson] } as unknown as CourseDoc

  const worked = workCourse(course)

  it('keeps every rule it is there to show', () => {
    const checked = checkCourse(worked.course, kinds)
    expect(worked.problems).toEqual([])
    expect(checked.ok ? [] : checked.problems).toEqual([])
    expect(craftProblems(course, kinds)).toEqual([])
    expect(lessonProblems(planned.plan, null, lesson)).toEqual([])
  })

  it('leaves the answer it stands in short enough to read', () => {
    expect(planKept(planned.plan, 'c1', null, kinds).length).toBeLessThan(16000)
  })
})
