// Older course files still open. Syntax's first export (schemaVersion 1) kept a lesson's text in
// "body"; here it becomes the lesson's first text page. Every change is reported, never silent.
export interface Upgraded {
  input: unknown
  notes: string[]
}

export function upgradeCourse(input: unknown): Upgraded {
  const notes: string[] = []
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { input, notes }
  const course = { ...(input as Record<string, unknown>) }
  if (Array.isArray(course.lessons)) {
    course.lessons = course.lessons.map((lesson, index) => {
      if (!lesson || typeof lesson !== 'object') return lesson
      const { body, ...rest } = lesson as Record<string, unknown>
      if (typeof body !== 'string' || 'pages' in rest) return lesson
      notes.push(`lessons[${index}].body became the lesson's first text page.`)
      return { ...rest, pages: [{ id: 'text-1', kind: 'text', input: { body } }] }
    })
  }
  return { input: course, notes }
}
