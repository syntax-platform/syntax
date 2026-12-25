// What can be counted is counted here, the same way for every maker, and never asked of a model.
import type { Part, Plain, Question } from './plain.ts'

const text = (part: Part) => ('say' in part ? part.say : 'ask' in part ? [part.ask, ...(part.options ?? []).map(option => option.text)].join(' ') : '')
export const wordsIn = (said: string) => said.replace(/```[\s\S]*?```/g, ' ').match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0
/** The words a learner reads before answering. Code and figures are not counted. */
export const pageWords = (page: Part[]) => wordsIn(page.map(text).join(' '))
export const questionsOn = (page: Part[]) => page.filter((part): part is Question => 'ask' in part)

const middle = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0
const share = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0)
/** A reply that only says "wrong" is no reply. */
const VERDICT = /\b(that|this|it|is|was|not|quite|right|correct|incorrect|wrong|try|again|sorry|no|oops)\b|['’]s\b/gi
const says = (reply: string | undefined) => !!reply && wordsIn(reply.replace(VERDICT, ' ')) > 1

export function measure(course: Plain) {
  const pages = course.lessons.flatMap(lesson => lesson.pages)
  const questions = pages.flatMap(questionsOn)
  const seen = questions.filter(question => !question.unseen)
  const wrongs = seen.flatMap(question => question.options?.filter(option => !option.right) ?? [])
  const reading = pages.filter(page => !questionsOn(page).length)
  const first = course.lessons.map(lesson => {
    const at = lesson.pages.findIndex(page => questionsOn(page).length)
    return lesson.pages.slice(0, at < 0 ? undefined : at).reduce((sum, page) => sum + pageWords(page), 0)
  })
  return {
    lessons: course.lessons.length,
    questions: questions.length,
    'pages a lesson': middle(course.lessons.map(lesson => lesson.pages.length)),
    'pages that ask %': share(pages.length - reading.length, pages.length),
    'words on a page': middle(pages.map(pageWords)),
    'words on a telling page': middle(reading.map(pageWords)),
    'most words on a page': Math.max(0, ...pages.map(pageWords)),
    'words before the first question': middle(first),
    'lessons that open by asking %': share(course.lessons.filter(lesson => lesson.pages[0] && questionsOn(lesson.pages[0]).length).length, course.lessons.length),
    'only picking from a list %': share(questions.filter(question => question.options).length, questions.length),
    'questions that answer a mistake %': seen.length ? share(seen.filter(question => says(question.otherwise) || question.wrong?.some(wrong => says(wrong.reply)) || question.options?.some(option => says(option.reply))).length, seen.length) : 'not seen',
    'wrong options with their own reply %': share(wrongs.filter(option => says(option.reply)).length, wrongs.length),
  }
}
export type Counts = ReturnType<typeof measure>
