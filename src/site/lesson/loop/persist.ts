// Where a lesson was left, beside course progress so an older finish still counts.
import type { PageAnswer } from '../../course/pageTypes'
import { logWarn } from '../../core/log'

const KEY = 'syntax.lesson.loop.v1'

export interface LessonPlace {
  state: unknown
  answers: Record<string, PageAnswer>
  /** What each page was when it was saved, so an edited page is asked again and the rest is kept. */
  signatures?: Record<string, string>
}

/** A short fingerprint of a page's kind and content. Two pages with the same fingerprint ask the same thing. */
export function pageSignature(page: { kind: string; input: unknown }): string {
  const text = `${page.kind}:${JSON.stringify(page.input ?? null)}`
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

/** The pages whose saved fingerprint differs from the page now. A place saved without fingerprints names none. */
export function changedPages(
  saved: Record<string, string> | undefined,
  now: Record<string, string>,
): Set<string> {
  const changed = new Set<string>()
  if (!saved) return changed
  for (const [id, signature] of Object.entries(now)) {
    if (saved[id] !== undefined && saved[id] !== signature) changed.add(id)
  }
  return changed
}

function placeKey(courseId: string, lessonId: string): string {
  return `${courseId}/${lessonId}`
}

function readMap(): Record<string, LessonPlace> {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed as Record<string, LessonPlace>
  } catch {
    return {}
  }
}

export function loadPlace(courseId: string, lessonId: string): LessonPlace | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      logWarn('lesson', 'lesson.place_unreadable', 'Saved progress for this lesson could not be read. Starting at the beginning.', {
        courseId,
        lessonId,
      })
      return null
    }
    const place = (parsed as Record<string, unknown>)[placeKey(courseId, lessonId)]
    if (!place || typeof place !== 'object') return null
    const answers = (place as LessonPlace).answers
    const signatures = (place as LessonPlace).signatures
    return {
      state: (place as LessonPlace).state,
      answers: answers && typeof answers === 'object' ? answers : {},
      ...(signatures && typeof signatures === 'object' ? { signatures } : {}),
    }
  } catch {
    logWarn('lesson', 'lesson.place_unreadable', 'Saved progress for this lesson could not be read. Starting at the beginning.', {
      courseId,
      lessonId,
    })
    return null
  }
}

export function savePlace(courseId: string, lessonId: string, place: LessonPlace): void {
  try {
    const map = readMap()
    map[placeKey(courseId, lessonId)] = place
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    logWarn('lesson', 'lesson.place_unreadable', 'This lesson could not be saved on this device. It will start over next time.', {
      courseId,
      lessonId,
    })
  }
}

export function clearPlace(courseId: string, lessonId: string): void {
  try {
    const map = readMap()
    delete map[placeKey(courseId, lessonId)]
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    // The next open starts at the beginning, which is what Start Over asked for.
  }
}
