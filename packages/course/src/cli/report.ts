// What check and work say. A person sees the course with each lesson's pages ticked off; anyone else gets
// a line for each problem. Both say the same things.
import { basename } from 'node:path'
import type { CourseDoc } from '../doc.js'
import type { Problem } from '../check.js'
import { amber, bold, courseColour, dim, ease, green, pad, red, width, wrap, type Screen } from './terminal.js'

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export interface Report { file: string; course: unknown; notes: readonly string[]; problems: readonly Problem[]; warnings: readonly Problem[] }

const lessonsOf = (course: unknown): { name?: unknown; pages?: unknown }[] => {
  const lessons = (course as Partial<CourseDoc> | null)?.lessons
  return Array.isArray(lessons) ? lessons.map(lesson => lesson ?? {}) : []
}

/** "lessons[2].pages[3].input.answer" as numbers: lesson 2, page 3, and the rest of the path. */
function place(at: string) {
  const [, lesson, page, rest] = /^lessons\[(\d+)\](?:\.pages\[(\d+)\])?\.?(.*)$/.exec(at) ?? []
  return lesson === undefined ? null : { lesson: Number(lesson), page: page === undefined ? null : Number(page), rest: rest ?? '' }
}

export function reportInLines({ file, course, notes, problems, warnings }: Report): string {
  return [
    ...notes.map(note => `  upgraded: ${note}`),
    problems.length ? `${file}: ${count(problems.length, 'problem')}` : `${file}: no problems. ${count(lessonsOf(course).length, 'lesson')}.`,
    ...problems.map(p => `  ${p.at}: ${p.message}`),
    ...(warnings.length ? [count(warnings.length, 'warning'), ...warnings.map(w => `  ${w.at}: ${w.message}`)] : []),
  ].join('\n') + '\n'
}

function drawn({ file, course, notes, problems, warnings }: Report): (t: number) => string[] {
  const { name, colour } = (course ?? {}) as Partial<CourseDoc>
  const accent = courseColour(typeof colour === 'string' ? colour : undefined)
  const lessons = lessonsOf(course)
  const names = lessons.map((lesson, i) => (typeof lesson.name === 'string' ? lesson.name : `Lesson ${i + 1}`))
  const column = Math.min(40, Math.max(0, ...names.map(width)))
  const said = (found: readonly Problem[], mark: string, inside: (at: ReturnType<typeof place>) => boolean) =>
    found.filter(p => inside(place(p.at))).flatMap(p => {
      const at = place(p.at)
      const where = at ? [at.page === null ? '' : `Page ${at.page + 1}`, at.rest].filter(Boolean).join(', ') : p.at
      return [`      ${mark} ${where}`, ...wrap(p.message, 68).map(line => `        ${dim(line)}`)]
    })
  const pages = lessons.map(lesson => (Array.isArray(lesson.pages) ? lesson.pages.length : 0))
  const all = Math.max(1, pages.reduce((sum, n) => sum + n, 0))

  return t => {
    const lines = ['', `  ${bold(typeof name === 'string' ? name : 'Course')}  ${dim(basename(file))}`, '', ...notes.map(note => `  ${dim(`Upgraded: ${note}`)}`)]
    let left = Math.ceil(all * t)
    lessons.forEach((_, i) => {
      const seen = Math.min(left, pages[i]!)
      left -= seen
      const bad = (page: number | null) => problems.some(p => { const at = place(p.at); return at?.lesson === i && (page === null || at.page === page) })
      const dots = Array.from({ length: pages[i]! }, (_, page) => (page >= seen ? dim('·') : bad(page) ? red('✗') : accent('●'))).join('')
      const through = seen === pages[i] && (seen > 0 || t === 1)
      lines.push(`  ${!through ? dim('·') : bad(null) ? red('✗') : green('✓')} ${pad(names[i]!, column)}  ${dots}`)
      if (t === 1) lines.push(...said(problems, red('✗'), at => at?.lesson === i), ...said(warnings, amber('!'), at => at?.lesson === i))
    })
    if (t < 1) return lines
    const size = `${count(lessons.length, 'lesson')}, ${count(pages.reduce((sum, n) => sum + n, 0), 'page')}`
    const better = warnings.length ? `  ${amber(`${count(warnings.length, 'thing')} to make better.`)}` : ''
    lines.push(...said(problems, red('✗'), at => !at), ...(lessons.length ? [''] : []),
      `  ${problems.length ? red(bold(`${count(problems.length, 'problem')} to fix.`)) : green(bold('No problems.'))}  ${dim(`${size}.`)}${better}`, '')
    return lines
  }
}

export async function reportToPerson(screen: Screen, report: Report) {
  const lines = drawn(report)
  await screen.animate(520, t => lines(t === 1 ? 1 : Math.min(0.999, ease(t))))
}
