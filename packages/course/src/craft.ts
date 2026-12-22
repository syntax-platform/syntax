// What makes a course poor to learn from, found by reading it. checkCourse says whether a course works; this
// says whether it teaches. An AI's course is refused for these, each with a sentence that says how to fix it.
// A person's own course never is.
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import type { KindRegistry } from './kinds.js'
import type { Problem } from './problems.js'

export const craftFixes = {
  'reading-twice': 'Put a page to do between them, or move the second one\'s idea into a question and its "why".',
  'reading-most': 'Turn reading pages into pages to do: let the learner try first, then say why in "why".',
  'reading-long': 'Keep the one sentence the next page needs. Move the rest into the "why" of the pages where it matters.',
  'reading-list': 'Ask with it instead: match-pairs for names and meanings, put-in-order for steps, choose-many for what belongs.',
  'nothing-to-do': 'Add pages where the learner answers, builds, orders or moves something.',
  'one-kind-only': 'Change some to another kind: put-in-order for steps or lines of code, match-pairs, keypad for a number to work out, plot, write-code.',
  'asks-about-the-text': 'Ask about the thing itself, with a case the learner has not seen.',
  'not-on-the-page': 'Put it in "before" again, changed as the question says. The learner sees one page at a time.',
  'silent-mistake': 'Give each wrong choice a "hint": what the person who picks it is thinking, and what to look at.',
  'hint-gives-answer': 'Point at what to look at. The learner still has to find the answer.',
  'no-reason': 'Add "why": one or two sentences on why the right answer is right.',
}
type Code = keyof typeof craftFixes

/** The longest a page of reading may be: about 60 words, which is one idea. */
export const READING_LIMIT = 400
/** Of a lesson's pages, the share that may be only for reading. */
export const READING_SHARE = 0.4

const isReading = (page: PageDoc) => page.kind === 'text'
const LIST_LINE = /^[ \t]*(?:[•*–-]|\d+[.)])[ \t]+\S/gm
/** Questions about what the course said, which looking back answers and which teach nothing. A text the lesson itself
 *  is about, a poem or a sign, is fair to ask about, so only the course's own names count. */
const OWN = '(?:the|this|our) (?:tutorial|lesson|course|previous page|last page|page above|reading above)'
const SAID = '(?:say|give|mention|list|describe|explain|call|recommend|teach)(?:s|d|ed|es)?|said|gave|taught'
const ABOUT_THE_TEXT = new RegExp(`\\baccording to ${OWN}\\b|\\b${OWN}\\b[^?.]{0,40}\\b(?:${SAID})\\b`, 'i')

/** A question about a program or picture from an earlier page, which the learner can no longer see. */
const THING = '(?:program|code|chart|graph|picture|diagram|table|example|drawing)'
const FROM_BEFORE = new RegExp(`(?:^|[.?!]\\s+)(?:now,? |in |with |use |take )*the same ${THING}\\b|\\bthe (?:previous|earlier) ${THING}\\b|\\b${THING} (?:from|on|in) the (?:previous|last|earlier) (?:page|question|step)\\b`, 'i')

const words = (text: string) => ` ${text.toLowerCase().replace(/[`$*_"'“”‘’]/g, '').replace(/[^\p{L}\p{N}.+%/=<>-]+/gu, ' ').replace(/[.](?=\s|$)/g, '').trim()} `

type Choice = { id: string; label: string; hint?: string }

function pageProblems(page: PageDoc, kinds: KindRegistry): { code: Code; field: string; message: string }[] {
  const input = page.input as Record<string, any>
  const found: { code: Code; field: string; message: string }[] = []
  if (isReading(page)) {
    const body = String(input.body ?? '')
    const items = body.match(LIST_LINE)?.length ?? 0
    if (items >= 3) found.push({ code: 'reading-list', field: 'body', message: `This is a list of ${items} things to read. Nobody learns from a list they only look at.` })
    if (body.length > READING_LIMIT) found.push({ code: 'reading-long', field: 'body', message: `This is ${body.length} characters to read, and ${READING_LIMIT} is the most.` })
    return found
  }
  const prompt = String(input.prompt ?? '')
  if (ABOUT_THE_TEXT.test(prompt)) found.push({ code: 'asks-about-the-text', field: 'prompt', message: 'This asks what the course said, not whether the learner understands.' })

  if (page.kind !== 'plot' && !page.before?.length && FROM_BEFORE.test(prompt)) found.push({ code: 'not-on-the-page', field: 'prompt', message: 'This asks about something from an earlier page, and it is not on this one.' })

  if (page.kind === 'choose-one' || page.kind === 'choose-many') {
    const right = new Set<string>(page.kind === 'choose-one' ? [input.answer] : input.answers)
    const choices = input.choices as Choice[]
    const silent = choices.filter(choice => !right.has(choice.id) && !choice.hint?.trim())
    // The page's own hint answers for every wrong choice without one.
    if (silent.length && !String(input.hint ?? '').trim()) found.push({ code: 'silent-mistake', field: 'choices', message: `${silent.map(c => `"${c.label}"`).join(', ')} ${silent.length === 1 ? 'is' : 'are'} wrong, and nothing tells the learner why.` })
    if (page.kind === 'choose-one') {
      const answer = choices.find(choice => right.has(choice.id))!.label
      const seen = words(prompt)
      const told = choices.filter(choice => !right.has(choice.id) && choice.hint && words(choice.hint).includes(words(answer)))
      // Words already in the question are not given away by a hint that repeats them.
      if (told.length && !seen.includes(words(answer))) found.push({ code: 'hint-gives-answer', field: 'choices', message: `The ${told.length > 1 ? 'hints' : 'hint'} for ${told.map(c => `"${c.label}"`).join(' and ')} ${told.length > 1 ? 'say' : 'says'} the right answer, "${answer}".` })
    }
  }
  if (kinds.get(page.kind)?.warnWithoutWhy && !String(input.why ?? '').trim()) {
    found.push({ code: 'no-reason', field: 'why', message: 'The learner answers and is never told why it is right.' })
  }
  return found
}

function lessonProblems(lesson: LessonDoc): { code: Code; page?: number; message: string }[] {
  const { pages } = lesson
  const found: { code: Code; page?: number; message: string }[] = []
  const reading = pages.filter(isReading).length
  const doing = pages.filter(page => !isReading(page) && page.kind !== 'read-code')
  pages.forEach((page, i) => {
    if (i && isReading(page) && isReading(pages[i - 1]!)) found.push({ code: 'reading-twice', page: i, message: `"${pages[i - 1]!.id}" and "${page.id}" are two pages of reading in a row.` })
  })
  if (pages.length >= 3 && !doing.length) found.push({ code: 'nothing-to-do', message: `"${lesson.name}" has ${pages.length} pages and nothing for the learner to do.` })
  else if (pages.length >= 4 && reading / pages.length > READING_SHARE) found.push({ code: 'reading-most', message: `${reading} of the ${pages.length} pages of "${lesson.name}" are only for reading.` })
  if (doing.length >= 4 && doing.every(page => page.kind === 'choose-one')) found.push({ code: 'one-kind-only', message: `All ${doing.length} questions in "${lesson.name}" are choose-one.` })
  return found
}

/** Every reason this course would be poor to learn from. The course has passed checkCourse. */
export function craftProblems(course: Pick<CourseDoc, 'lessons'>, kinds: KindRegistry): Problem[] {
  const problem = (at: string, code: Code, message: string): Problem => ({ at, code, message, fix: craftFixes[code] })
  return course.lessons.flatMap((lesson, li) => [
    ...lessonProblems(lesson).map(({ code, page, message }) => problem(`lessons[${li}]${page === undefined ? '' : `.pages[${page}]`}`, code, message)),
    ...lesson.pages.flatMap((page, pi) => pageProblems(page, kinds).map(({ code, field, message }) => problem(`lessons[${li}].pages[${pi}].input.${field}`, code, message))),
  ])
}

/** The new reasons an edit brings, by lesson and page rather than position, so old ones never block an edit. */
export function craftProblemsAdded(before: CourseDoc, after: CourseDoc, kinds: KindRegistry): Problem[] {
  const keyOf = (course: CourseDoc, { at, code }: Problem) => {
    const [, li, pi] = /^lessons\[(\d+)\](?:\.pages\[(\d+)\])?/.exec(at)!
    const lesson = course.lessons[Number(li)]!
    return `${lesson.id}/${pi === undefined ? '' : lesson.pages[Number(pi)]!.id} ${code}`
  }
  const share = (course: CourseDoc, id: string) => {
    const pages = course.lessons.find(lesson => lesson.id === id)?.pages ?? []
    return pages.filter(isReading).length / (pages.length || 1)
  }
  /** A page to do, added to a lesson that is still mostly reading, is on the way to a good lesson. */
  const better = ({ at, code }: Problem) => {
    const { id } = after.lessons[Number(/\d+/.exec(at)![0])]!
    return code === 'reading-most' && before.lessons.some(lesson => lesson.id === id) && share(after, id) <= share(before, id)
  }
  const known = new Set(craftProblems(before, kinds).map(problem => keyOf(before, problem)))
  return craftProblems(after, kinds).filter(problem => !known.has(keyOf(after, problem)) && !better(problem))
}

/**
 * An AI nearly always writes the right choice first (32 of 33 in the first course ChatGPT made), so a learner
 * soon stops reading. This puts the choices of a page it wrote in an order drawn from the page itself, the
 * same every time. Choices that already stand in number order stay.
 */
export function mixChoices<P extends { id: string; kind: string; input: unknown }>(page: P): P {
  if (page.kind !== 'choose-one' && page.kind !== 'choose-many') return page
  const input = page.input as { choices?: Choice[] } | null
  const choices = input?.choices
  if (!Array.isArray(choices) || choices.length < 2 || choices.some(c => typeof c?.label !== 'string')) return page
  const numbers = choices.map(c => Number(c.label.replace(/[$,\s]/g, '')))
  if (numbers.every(Number.isFinite) && numbers.every((n, i) => !i || n > numbers[i - 1]!)) return page
  const draw = (id: string) => {
    let hash = 2166136261
    for (const char of `${page.id} ${id} ${choices.length}`) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619)
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
    return (hash ^ (hash >>> 13)) >>> 0
  }
  return { ...page, input: { ...input, choices: [...choices].sort((a, b) => draw(a.id) - draw(b.id)) } }
}
