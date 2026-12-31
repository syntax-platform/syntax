// A course as plain text for a reader.
import type { CourseDoc, PageDoc } from '@syntax-platform/course'

/** A course as a learner meets it, answers and replies included. */
export function asText(course: CourseDoc): string {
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
    ...course.lessons.map((lesson, n) => `## Lesson ${n + 1}: ${lesson.name}\n${lesson.pages.map(page).join('\n\n')}`),
  ].join('\n\n')
}
