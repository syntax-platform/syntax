// Checked edits for the flow. Every course change is one core operation. The words here are what a
// learner reads when a change is refused; the core's own sentence stays in the log.
import { applyOp, type CourseDoc, type OpCall, type PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../../course/kinds'
import type { AiName, MarkKind } from '../contract'

export const MARK_LABEL: Record<MarkKind, string> = {
  'too-hard': 'Too Hard',
  'too-easy': 'Too Easy',
  'looks-wrong': 'Looks Wrong',
  'more-like-this': 'More Like This',
}

export const MARK_KINDS: MarkKind[] = ['too-hard', 'too-easy', 'looks-wrong', 'more-like-this']

const AI_NAME: Record<AiName, string> = {
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  claude: 'Claude',
}

export function askLabel(ai: AiName): string {
  return `Ask ${AI_NAME[ai]} to Change Them`
}

export function markedLine(count: number): string {
  return count === 1 ? '1 Page Marked' : `${count} Pages Marked`
}

export function freshLine(count: number): string {
  return count === 1 ? '1 page is new.' : `${count} pages are new.`
}

export function pageCountLine(count: number): string {
  if (count === 0) return 'No pages'
  if (count === 1) return '1 page'
  return `${count} pages`
}

/** The words a person would point at on this page. */
export function pageCaption(page: PageDoc): string {
  const input = page.input as Record<string, unknown> | null
  if (!input || typeof input !== 'object') return 'A page'
  if (typeof input.prompt === 'string' && input.prompt.trim()) return input.prompt.trim()
  if (typeof input.title === 'string' && input.title.trim()) return input.title.trim()
  if (typeof input.body === 'string' && input.body.trim()) return input.body.trim()
  return 'A page'
}

export type WordsKey = 'prompt' | 'body' | 'title'

/** Which string a click on the real page was aiming at, if that page has one. */
export function wordsKey(page: PageDoc, hit: WordsKey): WordsKey | null {
  const input = page.input as Record<string, unknown> | null
  if (!input || typeof input !== 'object') return null
  if (hit === 'title' && typeof input.title === 'string') return 'title'
  if (hit === 'body' && typeof input.body === 'string') return 'body'
  if (hit === 'prompt' && typeof input.prompt === 'string') return 'prompt'
  if (hit === 'prompt' && typeof input.body === 'string') return 'body'
  return null
}

export function wordsLimit(key: WordsKey): number {
  if (key === 'title') return 80
  if (key === 'body') return 1200
  return 400
}

export function inputWithWords(page: PageDoc, key: WordsKey, value: string): unknown {
  const input = { ...(page.input as Record<string, unknown>) }
  const trimmed = value.trim()
  if (key === 'title' && !trimmed) delete input.title
  else input[key] = trimmed
  return input
}

/** Pages whose words, kind, or lesson changed. New pages count too. */
export function changedPageIds(before: CourseDoc, after: CourseDoc): string[] {
  const prior = new Map<string, { lessonId: string; json: string }>()
  for (const lesson of before.lessons) {
    for (const page of lesson.pages) prior.set(page.id, { lessonId: lesson.id, json: JSON.stringify(page) })
  }
  const ids: string[] = []
  for (const lesson of after.lessons) {
    for (const page of lesson.pages) {
      const old = prior.get(page.id)
      if (!old || old.lessonId !== lesson.id || old.json !== JSON.stringify(page)) ids.push(page.id)
    }
  }
  return ids
}

export function freshPageId(course: CourseDoc, base: string): string {
  const used = new Set<string>()
  for (const lesson of course.lessons) for (const page of lesson.pages) used.add(page.id)
  const root = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'page'
  const candidates = [`${root}-copy`]
  for (let n = 2; n < 80; n += 1) candidates.push(`${root}-${n}`)
  for (const id of candidates) {
    const trimmed = id.slice(0, 64).replace(/-+$/g, '')
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed) && !used.has(trimmed)) return trimmed
  }
  return `page-${used.size + 1}`
}

export function duplicateCall(course: CourseDoc, lessonId: string, pageId: string): OpCall | null {
  const lesson = course.lessons.find(item => item.id === lessonId)
  const at = lesson?.pages.findIndex(page => page.id === pageId) ?? -1
  const page = at >= 0 ? lesson?.pages[at] : undefined
  if (!lesson || !page) return null
  return {
    op: 'page.add',
    args: {
      lessonId,
      at: at + 1,
      page: { id: freshPageId(course, page.id), kind: page.kind, input: page.input },
    },
  }
}

/**
 * `to` is the index after the page has been lifted out, which is what page.move expects.
 * Within a lesson, moving onto another page uses that page's current index.
 */
export function nudgePage(course: CourseDoc, lessonId: string, pageId: string, delta: -1 | 1): OpCall | null {
  const lessonIndex = course.lessons.findIndex(lesson => lesson.id === lessonId)
  if (lessonIndex < 0) return null
  const lesson = course.lessons[lessonIndex]!
  const index = lesson.pages.findIndex(page => page.id === pageId)
  if (index < 0) return null
  const next = index + delta
  if (next >= 0 && next < lesson.pages.length) {
    return { op: 'page.move', args: { lessonId, pageId, to: next } }
  }
  if (delta > 0) {
    const dest = course.lessons[lessonIndex + 1]
    if (!dest) return null
    return { op: 'page.move', args: { lessonId, pageId, toLessonId: dest.id, to: 0 } }
  }
  const dest = course.lessons[lessonIndex - 1]
  if (!dest) return null
  return { op: 'page.move', args: { lessonId, pageId, toLessonId: dest.id, to: dest.pages.length } }
}

export function nudgeLesson(course: CourseDoc, lessonId: string, delta: -1 | 1): OpCall | null {
  const from = course.lessons.findIndex(lesson => lesson.id === lessonId)
  const to = from + delta
  if (from < 0 || to < 0 || to >= course.lessons.length) return null
  return { op: 'lesson.move', args: { lessonId, to } }
}

/** Drop a page onto another page (`hover`) or at the end of a lesson (`end`). */
export function dropPage(
  course: CourseDoc,
  fromLessonId: string,
  pageId: string,
  toLessonId: string,
  hover: number | 'end',
): OpCall | null {
  const source = course.lessons.find(lesson => lesson.id === fromLessonId)
  const fromIndex = source?.pages.findIndex(page => page.id === pageId) ?? -1
  if (!source || fromIndex < 0) return null
  const same = fromLessonId === toLessonId
  if (hover === 'end') {
    if (same) {
      const to = source.pages.length - 1
      if (to === fromIndex) return null
      return { op: 'page.move', args: { lessonId: fromLessonId, pageId, to } }
    }
    const dest = course.lessons.find(lesson => lesson.id === toLessonId)
    if (!dest) return null
    return { op: 'page.move', args: { lessonId: fromLessonId, pageId, toLessonId, to: dest.pages.length } }
  }
  if (same) {
    if (hover === fromIndex) return null
    return { op: 'page.move', args: { lessonId: fromLessonId, pageId, to: hover } }
  }
  return { op: 'page.move', args: { lessonId: fromLessonId, pageId, toLessonId, to: hover } }
}

export function dropLesson(course: CourseDoc, lessonId: string, hover: number): OpCall | null {
  const from = course.lessons.findIndex(lesson => lesson.id === lessonId)
  if (from < 0 || hover < 0 || hover >= course.lessons.length || hover === from) return null
  return { op: 'lesson.move', args: { lessonId, to: hover } }
}

export function plainRefusal(fix: string): string {
  if (/has no pages/i.test(fix)) {
    return 'This lesson needs to keep a page. Duplicate it first, then move or remove the one you do not want.'
  }
  if (/80 character/i.test(fix) || /at most 80/i.test(fix)) {
    return 'A name can be at most 80 characters. Shorten it, then save.'
  }
  if (/cannot be empty/i.test(fix) || /needs a body/i.test(fix) || /needs some words/i.test(fix)) {
    return 'Those words cannot be empty. Write something, then save.'
  }
  if (/last position/i.test(fix) || /last place/i.test(fix)) {
    return 'That spot is past the end of the lesson. Drop it on a page instead.'
  }
  return 'That change did not go through. Try a smaller change, or ask your AI to do it.'
}

export type EditResult =
  | { ok: true; course: CourseDoc; undo: OpCall }
  | { ok: false; say: string; fix: string }

export function editCourse(course: CourseDoc, call: OpCall): EditResult {
  const result = applyOp(course, call, siteCourseKinds)
  if (!result.ok) return { ok: false, say: plainRefusal(result.fix), fix: result.fix }
  return { ok: true, course: result.course, undo: result.undo }
}
