// What can be counted in a course, and the course as plain text for a reader.
import type { CourseDoc, PageDoc } from '@syntax-platform/course'

const plain = (text: string) => text.replace(/```[\s\S]*?```/g, ' ')
export const wordsIn = (text: string) => plain(text).match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0

/** Every word of a page a learner has to read before answering. Code is not counted. */
export function pageWords(page: PageDoc): number {
  const input = page.input as Record<string, any>
  const said = [...(page.before ?? []).map(part => ('text' in part ? part.text : '')), input.body, input.prompt]
  for (const list of [input.choices, input.pairs, input.items, input.lines, input.tiles]) {
    for (const entry of Array.isArray(list) ? list : []) {
      said.push(...(typeof entry === 'string' ? [entry] : [entry.label, entry.left, entry.right, entry.text]))
    }
  }
  return wordsIn(said.filter(Boolean).join(' '))
}

const middle = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0

export function measure(course: CourseDoc) {
  const lessons = course.lessons
  const pages = lessons.flatMap(lesson => lesson.pages)
  const reading = pages.filter(page => page.kind === 'text')
  return {
    lessons: lessons.length,
    pages: pages.length,
    pagesALesson: middle(lessons.map(lesson => lesson.pages.length)),
    longestLesson: Math.max(0, ...lessons.map(lesson => lesson.pages.length)),
    wordsAPageToRead: middle(reading.map(pageWords)),
    mostWords: Math.max(0, ...pages.map(pageWords)),
    reading: Math.round((100 * reading.length) / (pages.length || 1)),
    kinds: new Set(pages.map(page => page.kind)).size,
    /** Different orders of kinds, over the lessons: 1 is a course where no two lessons go the same way. */
    shapes: Number((new Set(lessons.map(lesson => lesson.pages.map(page => page.kind).join())).size / (lessons.length || 1)).toFixed(2)),
  }
}

/** A course as a learner meets it, answers and replies included, for a judge to read. */
export function asText(course: CourseDoc, lessons = 6): string {
  const page = (one: PageDoc, n: number) => {
    const { body, prompt, ...rest } = one.input as Record<string, unknown>
    return [
      `[${n + 1}] ${one.kind}${one.task ? ` (${one.task})` : ''}`,
      ...(one.before ?? []).map(part => `shown above: ${JSON.stringify(part)}`),
      ...(body ? [String(body)] : []), ...(prompt ? [`Q: ${String(prompt)}`] : []),
      ...(Object.keys(rest).length ? [JSON.stringify(rest)] : []),
    ].join('\n')
  }
  return [
    `# ${course.name}\n${course.description ?? ''}`,
    `All lessons: ${course.lessons.map((lesson, n) => `${n + 1}. ${lesson.name} (${lesson.pages.length} pages)`).join('; ')}`,
    ...course.lessons.slice(0, lessons).map((lesson, n) => `## Lesson ${n + 1}: ${lesson.name}\n${lesson.pages.map(page).join('\n\n')}`),
  ].join('\n\n')
}
