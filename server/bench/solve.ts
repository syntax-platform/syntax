// Catches wrong answers. One AI solves every question without the key, then another holds its answers against the key.
import { createHash } from 'node:crypto'
import type { CourseDoc, PageDoc } from '@syntax-platform/course'
import { isRecord, readAs } from './read.ts'

export const SOLVER = 'sonnet'
export const CHECKER = 'opus'

/** Fields that give an answer away, in any lesson type. A new lesson type that keeps its answer in another field is
 *  added here; bench tests hold the ones there are. */
const KEYS = new Set(['answer', 'answers', 'also', 'instead', 'sameAs', 'solution', 'worked', 'goal', 'why', 'whyRight', 'hint', 'hints', 'mistakes', 'wrong', 'right', 'say', 'reply'])
const NOTHING_ASKED = new Set(['text', 'read-code', 'passage'])

/** The same order every time, and not the author's, which is often the right one. */
const mixed = <T>(list: readonly T[]) => list.map(item => [createHash('sha256').update(JSON.stringify(item)).digest('hex'), item] as const).sort(([a], [b]) => a.localeCompare(b)).map(([, item]) => item)

function hidden(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(hidden)
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).filter(([name]) => !KEYS.has(name)).map(([name, inside]) => [name, hidden(inside)]))
}

/** A page as its learner meets it: nothing of the key, and no list left in the order that answers it. */
export function asQuestion({ kind, task, before, input }: PageDoc): Record<string, unknown> {
  const given = input as Record<string, any>
  const shown = hidden(given) as Record<string, any>
  if (Array.isArray(shown.choices)) shown.choices = mixed(shown.choices)
  if (kind === 'put-in-order') shown.items = mixed((shown.items as any[]).map(item => (isRecord(item) ? item.label : item)))
  if (kind === 'match-pairs') {
    shown.left = given.pairs.map((pair: any) => pair.left)
    shown.right = mixed(given.pairs.map((pair: any) => pair.right))
    delete shown.pairs
  }
  if (kind === 'fill-gaps') {
    shown.tiles = mixed([...given.answers ?? [], ...given.extra ?? []])
    delete shown.extra
  }
  return { kind, ...(task ? { task } : {}), ...(before?.length ? { above: hidden(before) } : {}), ...shown }
}

export interface Question { id: string; page: PageDoc }
export const questionsOf = (course: CourseDoc): Question[] =>
  course.lessons.flatMap((lesson, l) => lesson.pages.map((page, p) => ({ id: `${l + 1}.${p + 1}`, page })).filter(({ page }) => !NOTHING_ASKED.has(page.kind)))

export interface Fault { id: string; fault: 'wrong-key' | 'unclear'; what: string }
export interface Checked { questions: number; faults: Fault[] }

const answersFit = (value: unknown): value is { answers: { id: string; answer: unknown }[] } => isRecord(value) && Array.isArray(value.answers)
const faultsFit = (value: unknown): value is { faults: Fault[] } =>
  isRecord(value) && Array.isArray(value.faults) && value.faults.every(one => isRecord(one) && (one.fault === 'wrong-key' || one.fault === 'unclear'))

export async function check(course: CourseDoc) {
  const questions = questionsOf(course)
  if (!questions.length) return { checked: { questions: 0, faults: [] } satisfies Checked, asked: [] }
  const asked = new Set(questions.map(({ id }) => id))
  const lessons = course.lessons.map((lesson, l) => `## Lesson ${l + 1}: ${lesson.name}\n${lesson.pages.map((page, p) => `[${l + 1}.${p + 1}]${asked.has(`${l + 1}.${p + 1}`) ? ' QUESTION' : ''} ${JSON.stringify(asQuestion(page))}`).join('\n')}`).join('\n\n')
  const solved = await readAs(SOLVER, `Below is a course, page by page. Answer every page marked QUESTION as its learner would who knows the subject well. You have no answer key. Think each one through. For code, give the finished code. If a question cannot be answered from what is shown, or has more than one right answer, say so.
Answer with JSON only: {"answers": [{"id": "1.2", "answer": "..."}]}

${lessons}`, answersFit)
  const theirs = new Map(solved.found.answers.map(one => [one.id, one.answer]))
  const both = questions.map(({ id, page }) => `[${id}] ${page.kind}\nshown: ${JSON.stringify(asQuestion(page))}\nthe course's key: ${JSON.stringify(page.input)}\nsolver: ${JSON.stringify(theirs.get(id) ?? 'no answer')}`).join('\n\n')
  const marked = await readAs(CHECKER, `You check the answer keys of a course. For each question you have what the learner is shown, the course's own key, and the answer of a solver who did not see the key.
Work each question out yourself. A solver who disagrees is a reason to look hard, not proof: the solver can be wrong. A solver who agrees is not proof either.
List only real faults:
- "wrong-key": the course would call a right answer wrong or a wrong answer right, or a reason or reply in the key states something false.
- "unclear": more than one answer is right, or it cannot be answered from what is shown.
Not faults: wording, style, a question that is too easy, an answer the solver gave in other words.
Answer with JSON only: {"faults": [{"id": "1.2", "fault": "wrong-key", "what": "one plain sentence"}]}

${both}`, faultsFit)
  const faults = marked.found.faults.filter(one => asked.has(one.id))
  return { checked: { questions: questions.length, faults } satisfies Checked, asked: [...solved.asked, ...marked.asked] }
}
