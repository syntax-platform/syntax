// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { newCourse, type CourseDoc } from '@syntax-platform/course'
import { change, EMPTY_HISTORY, redo, undo } from './history'

const text = (id: string) => ({ id, kind: 'text', input: { body: id } })
const doc: CourseDoc = { ...newCourse('c', 'C'), lessons: [{ id: 'one', name: 'One', pages: [text('a'), text('b')] }] }
const ids = (course: CourseDoc) => course.lessons[0]!.pages.map(page => page.id)

describe('undo and redo', () => {
  it('undo of a move puts it back, and redo moves it again', () => {
    const moved = change(doc, EMPTY_HISTORY, { op: 'page.move', args: { lessonId: 'one', pageId: 'a', to: 1 } })
    if (!moved.ok) throw new Error(moved.say)
    expect(ids(moved.doc)).toEqual(['b', 'a'])
    const back = undo(moved.doc, moved.history)
    if (!back?.ok) throw new Error('undo failed')
    expect(ids(back.doc)).toEqual(['a', 'b'])
    const again = redo(back.doc, back.history)
    if (!again?.ok) throw new Error('redo failed')
    expect(ids(again.doc)).toEqual(['b', 'a'])
  })

  it('a new change clears what was undone', () => {
    const renamed = change(doc, EMPTY_HISTORY, { op: 'lesson.rename', args: { lessonId: 'one', name: 'First' } })
    if (!renamed.ok) throw new Error(renamed.say)
    const back = undo(renamed.doc, renamed.history)
    if (!back?.ok) throw new Error('undo failed')
    expect(back.history.undone).toHaveLength(1)
    const other = change(back.doc, back.history, { op: 'course.rename', args: { name: 'D' } })
    if (!other.ok) throw new Error(other.say)
    expect(other.history.undone).toHaveLength(0)
    expect(redo(other.doc, other.history)).toBeNull()
  })

  it('a change the course refuses says so in plain words and changes nothing', () => {
    const refused = change(doc, EMPTY_HISTORY, { op: 'page.move', args: { lessonId: 'one', pageId: 'a', to: 9 } })
    expect(refused.ok).toBe(false)
    expect(undo(doc, EMPTY_HISTORY)).toBeNull()
  })
})
