/** Whether a course made with AI was right, as its learner said. */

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
    // With no room to save, the question is only asked once more.
  }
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
