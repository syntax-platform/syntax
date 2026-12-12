// Where a lesson was left, beside course progress so an older finish still counts.
import type { PageAnswer } from '../../course/pageTypes'
import { logWarn } from '../../core/log'

const KEY = 'syntax.lesson.loop.v1'

export interface LessonPlace {
  state: unknown
  answers: Record<string, PageAnswer>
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
    return {
      state: (place as LessonPlace).state,
      answers: answers && typeof answers === 'object' ? answers : {},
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
