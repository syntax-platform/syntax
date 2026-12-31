// What the AI reads after a tool call. The card gets the course itself in `_meta`; the AI gets a line or two.
import { ACTIONS, type ActionName, type CourseJobSnapshot } from '@syntax-platform/course/actions'
import { z } from 'zod'
import type { Refused } from './connection.ts'

const PROBLEMS_SHOWN = 8
const clip = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 3)}...` : text)
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Every refusal says what is wrong and what to do about it, so a small AI gets it right next time. */
export function refusalText(done: Refused): string {
  const lines = [done.error]
  for (const { at, message, fix } of done.problems?.slice(0, PROBLEMS_SHOWN) ?? []) {
    lines.push(`- ${at}: ${message}${fix && !message.includes(fix) ? ` ${fix}` : ''}`)
  }
  const more = (done.problems?.length ?? 0) - PROBLEMS_SHOWN
  if (more > 0) lines.push(`- and ${count(more, 'more problem')}.`)
  if (done.next) lines.push(done.next)
  return lines.join('\n')
}

/** What the AI gets as data. Some apps show their AI only this and not the words, so all it needs to go on is here too,
 *  except in an app whose AI reads both: there every word would be read, and paid for, twice. */
export function answerData(name: ActionName, args: Record<string, any>, answer: Record<string, any>, card: CourseJobSnapshot | undefined, runId: string, readsBoth = false): Record<string, unknown> | undefined {
  const step = {
    ...(answer.nextUnit ? { nextUnit: answer.nextUnit, courseId: answer.courseId } : {}),
    ...(name === 'plan_course' && answer.key ? { key: answer.key } : {}),
    ...((name === 'plan_course' || name === 'write_lesson') && answer.nextLessonId !== undefined
      ? { courseId: answer.courseId ?? args.courseId, nextLessonId: answer.nextLessonId } : {}),
  }
  if (readsBoth && name !== 'read_course') return step
  if (halfway(name, answer)) return { ...step, next: answer.text }
  switch (name) {
    // Only the card reads a course whole, and it has it beside the answer already.
    case 'read_course': return undefined
    case 'undo_run': return { runId: args.runId, undone: answer.undone, kept: answer.kept }
    case 'create_course': case 'write_lesson': case 'edit_course': case 'publish_course': case 'undo': case 'redo':
    case 'person_edit': case 'allow_publish': case 'take_back': return {
      courseId: card?.courseId ?? args.courseId ?? answer.id, version: card?.version ?? answer.version, runId, open: card?.urls?.create,
      ...(name === 'write_lesson' ? { ...step, next: answer.text } : {}),
      ...(name === 'publish_course' ? { number: answer.number, shownName: answer.shownName, url: answer.url } : {}),
    }
    default: return answer
  }
}

/** A lesson between the first and the last. Its AI has the course's id, link and run from the first, and gets them again
 *  with the last. Every id said once more is read again in every call after it. */
export const halfway = (name: ActionName, answer: Record<string, any>) => name === 'write_lesson' && answer.version > 1 && typeof answer.nextLessonId === 'string'

type Shape = { type?: unknown; description?: string; properties?: Record<string, Shape>; anyOf?: Shape[] }
/** Names and types only, one level deep: every conversation may be sent all of these before the AI does anything. A host
 *  refuses an answer that breaks its schema, and a course server of another age may leave a field out, so none is required. */
const flat = (shapes: Record<string, Shape> = {}) =>
  Object.fromEntries(Object.entries(shapes).map(([name, { type, anyOf }]) => [name, type ? { type } : anyOf?.every(one => one.type) ? { type: anyOf.map(one => one.type) } : {}])) as Record<string, Shape>
const OPEN: Shape = { type: 'string', description: 'Course link.' }
const RUN: Shape = { type: 'string', description: 'undo_run id. day_ covers all chats that day.' }

/** The shape of `answerData`, for a host to read before it calls. */
export function answerSchema(name: ActionName): { type: 'object' } & Shape {
  const whole = z.toJSONSchema(ACTIONS[name].answer, { io: 'input', unrepresentable: 'any' }) as Shape
  const own = flat(Object.assign({}, whole.properties, ...(whole.anyOf ?? []).map(one => one.properties)))
  switch (name) {
    case 'undo_run': return { type: 'object', properties: { runId: RUN, ...own } }
    case 'read_outline': return { type: 'object', properties: { open: OPEN, ...own } }
    case 'write_lesson': case 'edit_course': case 'publish_course': case 'undo': return {
      type: 'object',
      properties: {
        courseId: { type: 'string' }, version: { type: 'integer' }, runId: RUN, open: OPEN,
        ...(name === 'write_lesson' ? { nextLessonId: own.nextLessonId!, nextUnit: own.nextUnit!, next: { type: 'string', description: 'What to do now.' } } : {}),
        ...(name === 'publish_course' ? { number: own.number!, shownName: own.shownName!, url: { type: 'string', description: 'Where learners find it.' } } : {}),
      },
    }
    default: return { type: 'object', properties: own }
  }
}

export function answerText(name: ActionName, answer: Record<string, any>, card: CourseJobSnapshot | undefined): string {
  const title = card?.courseName ? `"${clip(card.courseName, 80)}"` : 'the course'
  const id = `courseId: ${card?.courseId}`
  const open = card?.urls?.create ? ` at ${card.urls.create}` : ''
  switch (name) {
    case 'create_course': {
      const lessons = card?.outline?.lessons ?? []
      const pages = lessons.reduce((n, lesson) => n + lesson.pages.length, 0)
      return `Created ${title} (${id}, version: ${answer.version}, ${count(lessons.length, 'lesson')}, ${count(pages, 'page')}). The person can play it now${open}.`
    }
    // The server writes these: what to send next depends on the subject and the plan, which it holds.
    case 'plan_course': return String(answer.text)
    case 'write_lesson': return halfway(name, answer) ? `Saved.\n\n${answer.text}` : `Saved. The person can play it now${open} (${id}).\n\n${answer.text}`
    case 'edit_course': {
      const note = answer.change?.summary ? `: ${clip(answer.change.summary, 120)}` : ''
      return `Saved version ${answer.version} of ${title} (${id}, ${count(answer.change?.ops?.length ?? 1, 'edit')}${note}).`
    }
    case 'undo': return `Undid version ${answer.change?.undoes ?? '?'} on ${title} (${id}, now version ${answer.version}).`
    case 'redo': return `Redid version ${answer.change?.undoes ?? '?'} on ${title} (${id}, now version ${answer.version}).`
    case 'undo_run': {
      const kept = (answer.kept ?? []) as { name: string; reason: string }[]
      const why = kept.length ? ` Kept ${kept.length}: ${kept.slice(0, 3).map(k => `${clip(k.name, 40)} (${k.reason})`).join('; ')}.` : ''
      return `Undid ${count(answer.undone.length, 'course')}.${why}`
    }
    case 'person_edit': return `Saved the person's edit as version ${answer.version} of ${title}.`
    case 'allow_publish': return String(answer.guide)
    case 'take_back': return `The person took ${title} back: it is no longer published.`
    case 'publish_course':
      return `Published ${title} as release ${answer.number}, shown under "${answer.shownName}". Learners find it at ${answer.url}. Tell the person it is live; they can take it back in the card or in Syntax Create.`
    case 'guide': {
      if (!answer.topics.length) return String(answer.text)
      const topics = (answer.topics as { topic: string; title: string }[]).map(({ topic, title }) => `- ${topic}: ${title}`)
      return `${answer.text}\n\nOpen a topic with guide and its name:\n${topics.join('\n')}`
    }
    default: return JSON.stringify(answer)
  }
}
