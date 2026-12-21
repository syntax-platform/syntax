// SPDX-License-Identifier: AGPL-3.0-or-later
// Where every page of a course stands on the canvas: each lesson is one row of its pages, the rows one
// under another. Pages are laid out, never placed by hand, so nothing here is saved.
import type { CourseDoc } from '@syntax-platform/course'
import { ARTBOARD_W } from '../aiWindow/cardHelpers'
import type { Box } from './camera'

export const PAGE_W = ARTBOARD_W
/** The height a page is given until it has been drawn and measured. */
export const PAGE_H = 560
export const PAGE_GAP = 48
/** The lesson's name above its row. */
export const LESSON_HEAD = 44
export const LESSON_GAP = 96

export interface PlacedPage extends Box {
  lessonId: string
  pageId: string
  /** Counted through the whole course from 1, as the learner meets them. */
  number: number
}

export interface PlacedLesson extends Box {
  lessonId: string
  name: string
}

export interface Layout {
  pages: PlacedPage[]
  lessons: PlacedLesson[]
  bounds: Box
}

/** Lays the course out. `heights` holds pages already drawn and measured, by page id; a row is as tall as its tallest page. */
export function layoutOf(doc: CourseDoc, heights: Readonly<Record<string, number>> = {}): Layout {
  const pages: PlacedPage[] = []
  const lessons: PlacedLesson[] = []
  let y = 0
  let number = 0
  let widest = PAGE_W
  for (const lesson of doc.lessons) {
    const rowTop = y + LESSON_HEAD
    const tallest = Math.max(PAGE_H, ...lesson.pages.map(page => heights[page.id] ?? 0))
    lesson.pages.forEach((page, index) => {
      number += 1
      pages.push({
        lessonId: lesson.id,
        pageId: page.id,
        number,
        x: index * (PAGE_W + PAGE_GAP),
        y: rowTop,
        width: PAGE_W,
        height: heights[page.id] ?? PAGE_H,
      })
    })
    const width = Math.max(PAGE_W, lesson.pages.length * (PAGE_W + PAGE_GAP) - PAGE_GAP)
    widest = Math.max(widest, width)
    lessons.push({ lessonId: lesson.id, name: lesson.name, x: 0, y, width, height: LESSON_HEAD + tallest })
    y = rowTop + tallest + LESSON_GAP
  }
  const height = Math.max(PAGE_H, y - LESSON_GAP)
  return { pages, lessons, bounds: { x: 0, y: 0, width: widest, height } }
}

/** True when two boxes share any area. */
export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** `box` grown by `by` on every side. */
export function grown(box: Box, by: number): Box {
  return { x: box.x - by, y: box.y - by, width: box.width + by * 2, height: box.height + by * 2 }
}
