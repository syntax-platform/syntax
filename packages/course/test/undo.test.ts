// Every edit returns the call that undoes it, and that undo restores the course exactly:
// the same JSON text, field order included, for any course the checker has read.
import { describe, expect, it } from 'vitest'
import { applyOp, builtInLessonTypes, checkCourse, newCourse, type CourseDoc, type OpCall } from '../src/index.js'

const lessonTypes = builtInLessonTypes()

const choose = (id: string) => ({
  id,
  before: [{ text: 'Compare the rise with the run.' }],
  kind: 'choose-one',
  task: 'Pick one',
  input: { prompt: 'Rise 2, run 4?', choices: [{ id: 'a', label: '1/2' }, { id: 'b', label: '2' }], answer: 'a' },
})

function bare(): CourseDoc {
  return {
    ...newCourse('slope', 'Slope of a Line'),
    lessons: [
      { id: 'rise', name: 'Rise over Run', pages: [{ id: 'read', kind: 'text', input: { body: 'Slope is rise over run.' } }, choose('try')] },
      { id: 'steep', name: 'Steeper Lines', pages: [{ id: 'note', kind: 'text', input: { body: 'Bigger slope, steeper line.' } }] },
    ],
  }
}

function dressed(): CourseDoc {
  return {
    ...bare(), description: 'How steep a line is.', facts: ['A ramp for a wheelchair has a slope of about one in twelve.'],
    colour: 'blue', picture: 'mountain', subject: 'Maths', author: '', levelSize: 7,
  }
}

const CALLS: OpCall[] = [
  { op: 'course.rename', args: { name: 'Slopes' } },
  { op: 'course.set', args: { colour: 'rose' } },
  { op: 'course.set', args: { picture: 'hill' } },
  { op: 'course.set', args: { subject: 'Geometry' } },
  { op: 'course.set', args: { author: 'Alex' } },
  { op: 'course.set', args: { levelSize: 3 } },
  { op: 'course.set', args: { colour: null, picture: null, subject: null, author: null } },
  { op: 'course.describe', args: { description: 'New words.' } },
  { op: 'course.describe', args: { description: '' } },
  { op: 'course.describe', args: { facts: ['The steepest street in the world is in Wales.'] } },
  { op: 'course.describe', args: { facts: [] } },
  { op: 'lesson.add', args: { id: 'flat', name: 'Flat Lines', at: 0, firstPage: { id: 'zero', kind: 'text', input: { body: 'A flat line has slope zero.' } } } },
  { op: 'lesson.add', args: { id: 'flat', name: 'Flat Lines', firstPage: { id: 'zero', kind: 'text', input: { body: 'A flat line has slope zero.' } } } },
  { op: 'lesson.remove', args: { lessonId: 'rise' } },
  { op: 'lesson.move', args: { lessonId: 'steep', to: 0 } },
  { op: 'lesson.rename', args: { lessonId: 'rise', name: 'Rise and Run' } },
  { op: 'page.add', args: { lessonId: 'rise', page: choose('again'), at: 1 } },
  { op: 'page.remove', args: { lessonId: 'rise', pageId: 'read' } },
  { op: 'page.set', args: { lessonId: 'rise', pageId: 'read', input: { body: 'Changed.' } } },
  { op: 'page.set', args: { lessonId: 'rise', pageId: 'try', task: '', input: choose('try').input } },
  { op: 'page.set', args: { lessonId: 'rise', pageId: 'try', before: null, input: choose('try').input } },
  { op: 'page.set', args: { lessonId: 'rise', pageId: 'read', task: 'Read this', input: { body: 'Slope is rise over run.' } } },
  { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', to: 0 } },
  { op: 'page.move', args: { lessonId: 'rise', pageId: 'read', toLessonId: 'steep', to: 1 } },
  { op: 'course.replace', args: { course: { ...bare(), name: 'Made Again', lessons: [bare().lessons[1]!] } } },
  { op: 'batch', args: { calls: [{ op: 'course.rename', args: { name: 'A' } }, { op: 'lesson.remove', args: { lessonId: 'steep' } }] } },
]

describe('undo is exact', () => {
  const older = () => ({ ...bare(), levelSize: undefined })
  for (const [label, make] of [['a course with no card details or level size', older], ['a course with all details', dressed]] as const) {
    for (const call of CALLS) {
      it(`${call.op} ${JSON.stringify(call.args).slice(0, 60)} on ${label}`, () => {
        // A stored course has been through the checker, which writes the fields in the format's order.
        const checked = checkCourse(make(), lessonTypes)
        if (!checked.ok) throw new Error(checked.problems[0]!.message)
        const before = checked.course
        const done = applyOp(before, call, lessonTypes)
        if (!done.ok) throw new Error(done.fix)
        const undone = applyOp(done.course, done.undo, lessonTypes)
        if (!undone.ok) throw new Error(undone.fix)
        expect(JSON.stringify(undone.course)).toBe(JSON.stringify(before))
      })
    }
  }
})

describe('problems are known by lesson and page, not position', () => {
  it('a good lesson can go in front of a broken one', () => {
    const course = bare()
    course.lessons[1]!.pages[0]!.input = { body: '' }
    const added = applyOp(
      course,
      { op: 'lesson.add', args: { id: 'flat', name: 'Flat Lines', at: 0, firstPage: { id: 'zero', kind: 'text', input: { body: 'Flat.' } } } },
      lessonTypes,
    )
    expect(added.ok).toBe(true)
  })

  it('an edit that breaks a page is still refused', () => {
    const refused = applyOp(bare(), { op: 'page.set', args: { lessonId: 'rise', pageId: 'read', input: { body: '' } } }, lessonTypes)
    expect(refused.ok).toBe(false)
  })
})

describe('course.replace', () => {
  it('keeps the course id and is refused when the new version has a problem', () => {
    const replaced = applyOp(bare(), { op: 'course.replace', args: { course: { ...bare(), id: 'other', name: 'Again' } } }, lessonTypes)
    expect(replaced.ok && replaced.course.id).toBe('slope')
    const broken = bare()
    broken.lessons[0]!.pages[0]!.input = { body: '' }
    expect(applyOp(bare(), { op: 'course.replace', args: { course: broken } }, lessonTypes).ok).toBe(false)
  })
})
