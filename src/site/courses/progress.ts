import { z } from 'zod'
import { LessonEngine, type LessonSave, type PageDoc, type ProgressStore } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { logWarn } from '../core/log'
import { setAside } from '../core/storage/setAside'
import { markCourseLessonFinished, readCourseProgress, LESSON_DRAFTS } from './deviceStore'

const legacy = z.object({
  state: z.object({
    order: z.array(z.string()), index: z.int().nonnegative(), mastered: z.array(z.string()),
    firstRight: z.array(z.string()), everMissed: z.array(z.string()), phase: z.string(),
    misses: z.int().nonnegative(), startedAt: z.number(), endedAt: z.number().nullable(),
  }),
  answers: z.record(z.string(), z.record(z.string(), z.unknown())),
  signatures: z.record(z.string(), z.string()).optional(),
})

/** The old save's fingerprint of a page, kept only to read those saves. */
function legacySignature(page: PageDoc): string {
  const text = page.kind + ':' + JSON.stringify(page.input ?? null)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}

/** Old keypad and tile saves kept only the verdict. Recover solved work from the checked key. */
function upgradePlace(raw: unknown, pages: readonly PageDoc[]): LessonSave | undefined {
  const prior = legacy.safeParse(raw)
  if (!prior.success) return undefined
  const { state, answers, signatures } = prior.data
  const save = new LessonEngine(pages, siteCourseKinds).save()
  const current = state.order[state.index]
  if (state.endedAt) save.spent = Math.max(0, state.endedAt - state.startedAt)
  for (const page of pages) {
    const id = page.id
    const v = save.visits[id]
    const at = state.order.indexOf(id)
    if (!v || at < 0 || (signatures?.[id] && signatures[id] !== legacySignature(page))) continue
    const work = answers[id]
    const rules = siteCourseKinds.get(page.kind)?.question
    const solved = state.mastered.includes(id)
    const value = work?.selected ?? work?.picked ?? work?.links ?? work?.order ?? work?.values
    if (value !== undefined) v.answer = value
    else if (solved && rules?.reveal) v.answer = rules.reveal(page.input, v.answer)
    if (solved) {
      v.phase = current === id && state.phase === 'right' ? 'right' : 'passed'
      v.misses = state.firstRight.includes(id) ? 0 : 1
    } else if (v.phase === 'read' && at < state.index) v.phase = 'passed'
    else if (current === id) {
      v.misses = state.misses
      if (state.phase === 'hint' && value !== undefined) v.phase = 'hint'
      if (state.phase === 'reveal') v.phase = 'reveal'
    }
    if (!solved && at < state.index && state.everMissed.includes(id)) {
      v.repeat = state.order.lastIndexOf(id) + 1
      if (id !== current && rules) v.answer = rules.begin(page.input)
    }
  }
  return save
}

// Only summaries go to account sync. Drafts contain the learner's work and stay on this device.
export function deviceProgress(course: string, lesson: string, pages: readonly PageDoc[], total: number,
  notice?: (message: string) => void) {
  const drafts = () => {
    const map = JSON.parse(localStorage.getItem(LESSON_DRAFTS) ?? '{}')
    if (!map || typeof map !== 'object' || Array.isArray(map)) throw Error('Unreadable draft list')
    return map as Record<string, unknown>
  }
  // A full disk fails on every key press. Say so once for this opening.
  const said = new Set<string>()
  const warn = (message: string) => {
    if (said.has(message)) return
    said.add(message)
    logWarn('lesson', 'lesson.place_unreadable', message, { course, lesson })
    notice?.(message)
  }
  return {
    get(courseId) {
      const result: ReturnType<ProgressStore['get']> = {}
      for (const id of readCourseProgress(courseId).completedLessonIds) result[id] = { finished: true }
      try {
        const prefix = courseId + '/'
        for (const [key, raw] of Object.entries(drafts())) {
          if (!key.startsWith(prefix)) continue
          const id = key.slice(prefix.length)
          const save = id === lesson ? upgradePlace(raw, pages) ?? raw : raw
          result[id] = { finished: result[id]?.finished ?? false, save: save as LessonSave }
        }
      } catch {
        // Put the damaged list aside, or it would stop every later save.
        setAside(LESSON_DRAFTS)
        warn('Your place could not be read. Start again from the first page.')
      }
      return result
    },
    set(courseId, lessonId, progress) {
      if (progress.finished && !markCourseLessonFinished(courseId, lessonId, total)) {
        const message = 'Could not save your finish. Free up space on this device and try again.'
        logWarn('lesson', 'lesson.finish_not_saved', message, { course, lesson })
        notice?.(message)
        return false
      }
      try {
        const map = drafts()
        map[courseId + '/' + lessonId] = progress.save
        localStorage.setItem(LESSON_DRAFTS, JSON.stringify(map))
      } catch {
        warn('This device could not save your place. Check your storage and try again.')
      }
      return true
    },
  } satisfies ProgressStore
}
