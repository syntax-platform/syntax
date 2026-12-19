// What one saved change did, in a few plain words, and where.
import type { OpCall } from '@syntax-platform/course'
import type { Place } from './types'
import type { WireChange, WireOutline } from './wire'

const WORDS: Record<string, readonly [one: string, many?: (count: number) => string]> = {
  'course.rename': ['Renamed the course'],
  'course.describe': ['Changed the description'],
  'course.set': ['Changed the course details'],
  'course.replace': ['Wrote the course again'],
  'lesson.add': ['Added a lesson', count => `Added ${count} lessons`],
  'lesson.remove': ['Removed a lesson', count => `Removed ${count} lessons`],
  'lesson.restore': ['Put a lesson back', count => `Put ${count} lessons back`],
  'lesson.move': ['Moved a lesson', count => `Moved ${count} lessons`],
  'lesson.rename': ['Renamed a lesson', count => `Renamed ${count} lessons`],
  'page.add': ['Added a page', count => `Added ${count} pages`],
  'page.remove': ['Removed a page', count => `Removed ${count} pages`],
  'page.set': ['Changed a page', count => `Changed ${count} pages`],
  'page.move': ['Moved a page', count => `Moved ${count} pages`],
}

/** A batch is several changes sent as one. */
function flat(ops: readonly OpCall[]): OpCall[] {
  return ops.flatMap(op => {
    const calls = op.op === 'batch' ? (op.args as { calls?: OpCall[] }).calls : undefined
    return calls ? flat(calls) : [op]
  })
}

export function stepWords(change: WireChange): string {
  if (change.kind === 'create') return 'Made the course'
  if (change.summary?.trim()) return change.summary.trim()
  const ops = flat(change.ops)
  const first = ops[0]
  const words = first && WORDS[first.op]
  if (!words) return 'Changed the course'
  const same = ops.filter(op => op.op === first.op).length
  if (same < ops.length) return `Made ${ops.length} changes`
  return same > 1 && words[1] ? words[1](same) : words[0]
}

interface OpPlace {
  lessonId?: string
  toLessonId?: string
  pageId?: string
  id?: string
  page?: { id?: string }
  firstPage?: { id?: string }
}

/** Where the last of the change's edits landed: that is where the AI is now. */
export function stepPlace(change: WireChange, course: { id: string; name: string; outline: WireOutline | null }): Place {
  const place: Place = { courseId: course.id, courseName: course.outline?.name ?? course.name }
  const last = flat(change.ops).at(-1)
  if (!last || change.kind === 'create' || last.op.startsWith('course.')) return place
  const args = (last.args ?? {}) as OpPlace
  const lessonId = args.toLessonId ?? args.lessonId ?? args.id
  const lesson = course.outline?.lessons.find(item => item.id === lessonId)
  if (!lesson) return place
  const pageId = args.pageId ?? args.page?.id ?? args.firstPage?.id
  const at = lesson.pages.findIndex(page => page.id === pageId)
  return {
    ...place,
    lessonId: lesson.id,
    lessonName: lesson.name,
    ...(at >= 0 ? { pageId, pageNumber: at + 1 } : {}),
  }
}

/** "Page 3 in Powers of Two", or the widest thing known. */
export function placeWords(place: Place): string {
  if (place.pageNumber && place.lessonName) return `Page ${place.pageNumber} in ${place.lessonName}`
  return place.lessonName ?? place.courseName
}
