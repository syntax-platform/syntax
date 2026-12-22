// What the AI reads after a tool call. The card gets the course itself in `_meta`; the AI gets a line or two.
import type { ActionName, CourseJobSnapshot } from '@syntax-platform/course/actions'
import type { Refused } from './connection.ts'

const PROBLEMS_SHOWN = 8
const clip = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 3)}...` : text)
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Every refusal says what is wrong and what to do about it, so a small AI gets it right next time. */
export function refusalText(done: Refused): string {
  const lines = [done.error]
  for (const { at, message, fix } of done.problems?.slice(0, PROBLEMS_SHOWN) ?? []) {
    lines.push(`- ${at}: ${message}${fix && fix !== message ? ` ${fix}` : ''}`)
  }
  const more = (done.problems?.length ?? 0) - PROBLEMS_SHOWN
  if (more > 0) lines.push(`- and ${count(more, 'more problem')}.`)
  if (done.next) lines.push(done.next)
  return lines.join('\n')
}

const NEXT = 'Next: add each other lesson with edit_course, lesson.add and its pages. Then open the guide topic review-a-course, fix what you find, and give the person the link.'

/** What the AI gets as data. Some apps show their AI only this and not the words, so the link and the next step are here too. */
export function answerData(name: ActionName, card: CourseJobSnapshot, runId: string) {
  return { courseId: card.courseId, version: card.version, runId, open: card.urls?.create, ...(name === 'create_course' ? { next: NEXT } : {}) }
}

export function answerText(name: ActionName, answer: Record<string, any>, card: CourseJobSnapshot | undefined): string {
  const title = card?.courseName ? `"${clip(card.courseName, 80)}"` : 'the course'
  const id = `courseId: ${card?.courseId}`
  const open = card?.urls?.create ? ` at ${card.urls.create}` : ''
  switch (name) {
    case 'create_course': {
      const lessons = card?.outline?.lessons ?? []
      const pages = lessons.reduce((n, lesson) => n + lesson.pages.length, 0)
      return `Created ${title} (${id}, version: ${answer.version}, ${count(lessons.length, 'lesson')}, ${count(pages, 'page')}). The person can play it now${open}. ${NEXT}`
    }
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
      const topics = (answer.topics as { topic: string; title: string }[]).map(({ topic, title }) => `- ${topic}: ${title}`)
      return `${answer.text}\n\nOpen a topic with guide and its name:\n${topics.join('\n')}`
    }
    default: return JSON.stringify(answer)
  }
}
