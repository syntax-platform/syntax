import { describe, expect, it } from 'vitest'
import { applyOp, checkCourse, isPlanned, newCourse, type CourseDoc } from '../src/index.js'
import { courseKinds } from '../src/parts/index.js'

const kinds = courseKinds()
const text = (body: string) => ({ kind: 'text', input: { body } })

function course(): CourseDoc {
  return { ...newCourse('loops', 'Loops'), lessons: [{ id: 'while', name: 'While', pages: [{ id: 'read', ...text('A loop repeats.') }] }] }
}

describe('planned lessons', () => {
  it('lets a lesson with an idea and no pages pass the check, and refuses one with neither', () => {
    const planned = { ...course(), lessons: [...course().lessons, { id: 'for', name: 'For', idea: 'Count with a for loop.', pages: [] }] }
    expect(checkCourse(planned, kinds).ok).toBe(true)
    expect(isPlanned(planned.lessons[1]!)).toBe(true)
    const empty = { ...course(), lessons: [{ id: 'for', name: 'For', pages: [] }] }
    expect(checkCourse(empty, kinds).problems.map(p => p.code)).toContain('empty-lesson')
  })

  it('adds a planned lesson with an id made from its name, and undo takes it out', () => {
    const added = applyOp(course(), { op: 'lesson.add', args: { name: 'For Loops!', idea: 'Count with a for loop.' } }, kinds)
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.course.lessons[1]).toEqual({ id: 'for-loops', name: 'For Loops!', idea: 'Count with a for loop.', pages: [] })
    const undone = applyOp(added.course, added.undo, kinds)
    expect(undone.ok && undone.course.lessons.map(l => l.id)).toEqual(['while'])
  })

  it('makes a second id when the name is taken', () => {
    const added = applyOp(course(), { op: 'lesson.add', args: { name: 'While', idea: 'Again.' } }, kinds)
    expect(added.ok && added.course.lessons[1]!.id).toBe('while-2')
  })

  it('refuses a lesson with neither pages nor an idea', () => {
    const added = applyOp(course(), { op: 'lesson.add', args: { name: 'For' } }, kinds)
    expect(added.ok).toBe(false)
  })

  it('writes a planned lesson whole, makes page ids from the kind, and undo leaves it planned again', () => {
    const plan = applyOp(course(), { op: 'lesson.add', args: { name: 'For', idea: 'Count.' } }, kinds)
    if (!plan.ok) throw new Error(plan.fix)
    const written = applyOp(plan.course, { op: 'lesson.write', args: { lessonId: 'for', pages: [text('One.'), text('Two.')] } }, kinds)
    if (!written.ok) throw new Error(written.fix)
    expect(written.course.lessons[1]!.pages.map(p => p.id)).toEqual(['text', 'text-2'])
    const undone = applyOp(written.course, written.undo, kinds)
    expect(undone.ok && undone.course.lessons[1]!.pages).toEqual([])
  })

  it('rewrites a written lesson, and undo puts the old pages back', () => {
    const written = applyOp(course(), { op: 'lesson.write', args: { lessonId: 'while', pages: [text('New.')] } }, kinds)
    if (!written.ok) throw new Error(written.fix)
    const undone = applyOp(written.course, written.undo, kinds)
    expect(undone.ok && undone.course.lessons[0]!.pages).toEqual(course().lessons[0]!.pages)
  })

  it('refuses page ids used twice in one write', () => {
    const written = applyOp(course(), { op: 'lesson.write', args: { lessonId: 'while', pages: [{ id: 'a', ...text('1.') }, { id: 'a', ...text('2.') }] } }, kinds)
    expect(written.ok).toBe(false)
  })

  it('adds a page without an id, choosing one the lesson does not have', () => {
    const added = applyOp(course(), { op: 'page.add', args: { lessonId: 'while', page: text('More.') } }, kinds)
    expect(added.ok && added.course.lessons[0]!.pages.map(p => p.id)).toEqual(['read', 'text'])
  })

  it('still reads a lesson.add saved with firstPage', () => {
    const added = applyOp(course(), { op: 'lesson.add', args: { id: 'old', name: 'Old', firstPage: { id: 'p', ...text('Hi.') } } }, kinds)
    expect(added.ok && added.course.lessons[1]!.pages.map(p => p.id)).toEqual(['p'])
  })
})
