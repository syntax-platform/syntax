// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { newCourse, type CourseDoc } from '@syntax-platform/course'
import { layoutOf, LESSON_GAP, LESSON_HEAD, PAGE_GAP, PAGE_H, PAGE_W } from './layout'

const text = (id: string) => ({ id, kind: 'text', input: { body: id } })

function course(): CourseDoc {
  return {
    ...newCourse('c', 'C'),
    lessons: [
      { id: 'one', name: 'One', pages: [text('a'), text('b'), text('c')] },
      { id: 'empty', name: 'Empty', pages: [] },
      { id: 'two', name: 'Two', pages: [text('d')] },
    ],
  }
}

describe('the layout', () => {
  it('lays each lesson out as a row, in order, numbering pages through the course', () => {
    const { pages, lessons } = layoutOf(course())
    expect(lessons.map(row => row.lessonId)).toEqual(['one', 'empty', 'two'])
    expect(pages.map(page => [page.pageId, page.number, page.x, page.y])).toEqual([
      ['a', 1, 0, LESSON_HEAD],
      ['b', 2, PAGE_W + PAGE_GAP, LESSON_HEAD],
      ['c', 3, (PAGE_W + PAGE_GAP) * 2, LESSON_HEAD],
      ['d', 4, 0, (LESSON_HEAD + PAGE_H + LESSON_GAP) * 2 + LESSON_HEAD],
    ])
  })

  it('keeps a row for a lesson with no pages', () => {
    const { lessons } = layoutOf(course())
    expect(lessons[1]).toMatchObject({ lessonId: 'empty', y: LESSON_HEAD + PAGE_H + LESSON_GAP, width: PAGE_W })
  })

  it('makes a row as tall as its tallest measured page', () => {
    const { lessons } = layoutOf(course(), { b: 900 })
    expect(lessons[0]!.height).toBe(LESSON_HEAD + 900)
    expect(lessons[1]!.y).toBe(LESSON_HEAD + 900 + LESSON_GAP)
  })
})
