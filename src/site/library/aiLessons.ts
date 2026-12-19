/** What the Library remembers about lessons made with AI: which were looked at first, and whether they were right. */

const PREVIEWED_KEY = 'syntax.v3.aiPreviewed.v1'
const FEEDBACK_KEY = 'syntax.v3.aiFeedback.v1'

export type AiFeedback = 'yes' | 'no'

export function isMadeWithAi(author: string): boolean {
  return /\bAI\b/i.test(author)
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // With no room to save, the lesson is only shown its preview once more.
  }
}

export function hasPreviewedAiLesson(courseId: string): boolean {
  const list = read(PREVIEWED_KEY)
  return Array.isArray(list) && list.includes(courseId)
}

export function markAiLessonPreviewed(courseId: string): void {
  const list = read(PREVIEWED_KEY)
  const known = Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  if (!known.includes(courseId)) write(PREVIEWED_KEY, [...known, courseId])
}

export function readAiFeedback(courseId: string): AiFeedback | null {
  const map = read(FEEDBACK_KEY) as Record<string, unknown> | null
  const answer = map?.[courseId]
  return answer === 'yes' || answer === 'no' ? answer : null
}

export function saveAiFeedback(courseId: string, answer: AiFeedback): void {
  const map = read(FEEDBACK_KEY)
  write(FEEDBACK_KEY, { ...(map && typeof map === 'object' ? map : {}), [courseId]: answer })
}
