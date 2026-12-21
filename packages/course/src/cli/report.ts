// What check and work say: a line for the result, then a line for each problem and warning.
import type { CourseDoc } from '../doc.js'
import type { Problem } from '../check.js'

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export interface Report { file: string; course: unknown; notes: readonly string[]; problems: readonly Problem[]; warnings: readonly Problem[] }

const lessonsOf = (course: unknown): { name?: unknown; pages?: unknown }[] => {
  const lessons = (course as Partial<CourseDoc> | null)?.lessons
  return Array.isArray(lessons) ? lessons.map(lesson => lesson ?? {}) : []
}

export function reportInLines({ file, course, notes, problems, warnings }: Report): string {
  return [
    ...notes.map(note => `  upgraded: ${note}`),
    problems.length ? `${file}: ${count(problems.length, 'problem')}` : `${file}: no problems. ${count(lessonsOf(course).length, 'lesson')}.`,
    ...problems.map(p => `  ${p.at}: ${p.message}`),
    ...(warnings.length ? [count(warnings.length, 'warning'), ...warnings.map(w => `  ${w.at}: ${w.message}`)] : []),
  ].join('\n') + '\n'
}
