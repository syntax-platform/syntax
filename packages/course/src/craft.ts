// What makes a course poor to learn from, found by reading it. checkCourse says whether a course works; this
// says whether it teaches. An AI's course is refused for these, each with a sentence that says how to fix it.
// A person's own course never is.
import { answerOf, askedAgain, askedTwice, certainFaults, onlyPress, pointsBack, TIMES_ASKED, toldAbove } from './certain.js'
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import { drawingFaults } from './drawing/check.js'
import { drawsAnswer, GraphShown, graphTrouble, typedTrouble } from './figures/graph.js'
import { claimTrouble } from './figures/bar-claim.js'
import { pieces } from './parts/core/text.js'
import { assemble, fillOfKey, shapeOf, type BuildFromTilesInput } from './parts/build-from-tiles/declaration.js'
import { lineTrouble } from './figures/number-line.js'
import { partTrouble, saysOf, type TextPart } from './figures/parts.js'
import type { LessonTypes } from './lesson-types.js'
import { lostMarks } from './lesson-types/passage.js'
import type { Problem } from './problems.js'
import { ALL_OFFERED, gateOf, somethingToMake, wordsFor, type Offers } from './offered.js'
import { judgedOn } from './judged.js'
import { INTRODUCTION_WORDS, introductionText, type IntroductionInput } from './lesson-types/core/introduction.js'
import { saidIn, TELLING, wordCount } from './said.js'

export const craftFixes = {
  'judges-learner': 'Leave those words out, and say what to do or what happens. Somebody who does not know it, or finds it hard, reads this too.',
  'reading-run': 'Put a page to do after the first or second of them, so the learner uses each thing as they meet it.',
  'reading-most': 'Add pages where the learner uses what was just explained.',
  'introduction-short': 'Tell the case with its numbers, what the subject is, and what they can do at the end, as you would say it to them.',
  'introduction-long': 'Keep the case, what the subject is, and what they can do at the end. Leave the rest to the lessons.',
  'reading-long': 'Say what it is and why, about the case they just did, and stop there. Give the next thing a page to do.',
  'parts-long': 'Say what it does, then the new word: about 35 words in all the parts together.',
  'part-not-there': 'Copy "on" exactly from the picture in "before". Only the last part may leave it out.',
  'page-heavy': 'Shorten the choices to a few words each, and the question to two or three short sentences. A text to read goes on a page of its own before the questions.',
  'mark-not-there': 'Copy the words of "mark" exactly from the passage page before it, or leave "mark" out.',
  'nothing-to-do': 'Add pages where the learner answers, builds, orders or moves something.',
  'only-choosing': 'Let the learner make the answer on some of them: {makes}.',
  'one-kind-only': 'Change some to another lesson type: {makes}.',
  'asks-about-the-text': 'Ask about the thing itself, with a case the learner has not seen.',
  'not-on-the-page': 'Put the thing itself, or its number, in the question or its picture. The learner sees one page at a time.',
  'only-press': 'Leave the answer out of the question, and ask for something they have to find out from what they see.',
  'told-above': 'Take the answer out of what stands before the question. Leave what they need to find it.',
  'code-not-shown': 'Put the code above the question: "before": [{ "figure": { "type": "code", "language": "...", "code": "..." } }], beside "input".',
  'fence-in-question': 'Take the fence out of the question. Put the program above it: "before": [{ "figure": { "type": "code", "language": "...", "code": "..." } }], beside "input".',
  'about-the-course': 'Leave the course out of it. Ask about the subject, or start teaching it.',
  'sends-away': 'Keep the learner here: show the code or the thing, and ask about it. They can try it elsewhere afterwards.',
  'silent-mistake': 'Give each wrong choice a "hint", or the page its "mistakes": what the person who gets it wrong is thinking, and what to look at.',
  'hint-gives-answer': 'Point at what to look at. The learner still has to find the answer.',
  'before-not-shown': 'Put the story in "prompt", one fact to a sentence, with "Let $d$ be the distance of the image in cm." for each letter. Leave "before" out.',
  'reply-gives-answer': 'Say what their answer would mean or do, and point at the one place to look again. Leave out only the number they have to find, and write the rest as maths, with its letters and digits.',
  'maths-as-text': 'Put a $ sign before the maths and one after it.',
  'no-reason': 'Add "why": what makes the right answer come out so, told from something on this page.',
  'only-picks': 'For tracing, ask what it prints with run-code, and in another language than Python with keypad and the code above it. For programming, let the learner complete, repair or write code.',
  'false-sum': 'Work it out again, then put right every number on this page that came from it.',
  'wrong-reply': 'Say what really gives this answer, or put the answer that mistake gives.',
  'thinking-aloud': 'Work it out again before you send it, and say only what is so.',
  'asked-twice': 'Change what has to be done, not only the words or the numbers: ask it backwards, leave out a step, or bring in the next thing. Or drop it.',
  'python-error': 'Show code that Python can read, or give the error it really answers with.',
  'not-code': 'Give each program its own code figure, with a text part before it for its name.',
  'drawing-wrong': 'Write every formula of the drawing with the names in its "values".',
  'picture-claim': 'Write in "shows" what that answer claims about the bars, so that the right one is true and a wrong one is not, or leave "shows" out.',
  'picture-false': 'Change the numbers of the picture until the right answer lands where the question asks and every wrong one can be seen on it.',
  'answers-unalike': 'Write them all the same way: only the numbers, with the unit in the question, or the unit on every one.',
  'kind-not-offered': 'Send this page whole as another lesson type: {asks}.',
  'crowded-name': 'Say what it teaches, one thing: "Counting With range". If it holds several subjects, make each its own lesson.',
}
type Code = keyof typeof craftFixes

/** The most words in the parts beside a picture. The advice is about 35, and a few more are no fault. */
export const PARTS_WORDS = 45
/** The most words on a page that asks something, choices included. */
export const ASKING_WORDS = 95
/** Of a lesson's pages, the share that may be only for reading. Explaining is not the fault: the course its learner
 *  liked best explains on half its pages, and one that never explained was the most disliked. */
export const READING_SHARE = 0.6
/** Pages of reading that may follow each other. */
export const READING_RUN = 2

const ONLY_CHOOSING = new Set(['choose-one', 'choose-many', 'match-pairs'])
/** Pages of words with nothing to answer. */
export const isReading = (page: Pick<PageDoc, 'kind'>) => page.kind === 'text' || page.kind === 'passage' || page.kind === 'introduction'
/** The title of the page of what a course teaches, which Syntax makes itself from its plan. */
export const LEARN_TITLE = 'What You’ll Learn'
/** Syntax's own page of what the course teaches, which the AI did not write, and which counts for no run of reading. */
const isLearnPage = (page: PageDoc) => page.kind === 'text' && (page.input as { title?: unknown } | undefined)?.title === LEARN_TITLE
/** Questions about what the course said, which looking back answers and which teach nothing. A text the lesson itself
 *  is about, a poem or a sign, is fair to ask about, so only the course's own names count. */
const OWN = '(?:the|this|our) (?:tutorial|lesson|course|previous page|last page|page above|reading above)'
const SAID = '(?:say|give|mention|list|describe|explain|call|recommend|teach)(?:s|d|ed|es)?|said|gave|taught'
const ABOUT_THE_TEXT = new RegExp(`\\baccording to ${OWN}\\b|\\b${OWN}\\b[^?.]{0,40}\\b(?:${SAID})\\b`, 'i')

/** A question about a program or picture from an earlier page, which the learner can no longer see. */
const THING = '(?:program|code|chart|graph|picture|diagram|table|example|drawing)'
const FROM_BEFORE = new RegExp(`(?:^|[.?!]\\s+)(?:now,? |in |with |use |take )*the same ${THING}\\b|\\bthe (?:previous|earlier) ${THING}\\b|\\b${THING} (?:from|on|in) the (?:previous|last|earlier) (?:page|question|step)\\b`, 'i')

/** Talk about the course where the subject should be: "What is the goal of this course?", "In this lesson you will learn". */
const ABOUT_THE_COURSE = /\b(?:goal|purpose|point|aim|focus|idea|order) of (?:this|the) (?:course|lesson|tutorial)\b|\b(?:this|the) (?:course|lesson|tutorial) (?:is|will|covers?|teaches|builds?|starts?|aims?|goes|has)\b|\bin (?:this|the next) (?:course|lesson|tutorial|page)\b|\bwelcome to (?:this|the) (?:course|lesson)\b/i
/** "What does this code print?" with no code to be seen. */
const ASKS_ABOUT_CODE = /\b(?:this|the) (?:code|program|snippet|loop|method|function|query|command) (?:print|show|do|return|output|display|give|run)|\b(?:what|which|how many)\b[^.?]*\b(?:this|these|the following) (?:code|program|snippet|line|lines|loop|method|function|query)\b/i
const SHOWS_CODE = /`|\[\[|=>|[;{}]/
/** Told to leave and work in another program. */
const SENDS_AWAY = /(?:^|[.!:]\s+|\bnow |\bthen |^build:?\s)(?:open|launch|install|download|start) (?:up )?(?:your |the |a |an )?(?:IDE|editor|terminal|command (?:line|prompt)|IntelliJ|Eclipse|VS ?Code|Visual Studio|JDK|Android Studio|project|console)\b/im

const words = (text: string) => ` ${text.toLowerCase().replace(/[`$*_"'“”‘’]/g, '').replace(/[^\p{L}\p{N}.+%/=<>-]+/gu, ' ').replace(/[.](?=\s|$)/g, '').trim()} `

/** "2" is also in "line 2" and "2 of them". */
const SHORT_ANSWER = 3

type Choice = { id: string; label: string; hint?: string; shows?: string; graph?: string }

/** Every line the tiles of a page can make. */
function everyLine({ line, equalTo, tiles, worked }: BuildFromTilesInput): string[] {
  return Object.keys(worked.table).map(key => assemble(shapeOf(line, equalTo ?? null), fillOfKey(tiles, key)))
}

/** What a picture above would show falsely, once the answers of this page are drawn into it. */
function falsePicture(page: PageDoc, lessonTypes: LessonTypes): string | null {
  const line = page.before?.map(part => ('figure' in part && part.figure.type === 'number-line' ? part.figure : null)).find(Boolean)
  const graph = page.before?.map(part => ('plot' in part && part.answer ? { plot: GraphShown.parse(part.plot), answer: part.answer } : null)).find(Boolean)
  if (!line && !graph) return null
  const lessonType = lessonTypes.get(page.kind)
  // Some lesson types work out their answers as they are read, and an author's own page does not carry them.
  const { data: input } = lessonType?.input.safeParse(page.input) ?? {}
  if (!lessonType || input === undefined) return null
  const { question } = lessonType
  const ideal = question?.rightAnswer?.(input) ?? question?.reveal?.(input, question.begin(input))
  const right = question?.says && ideal !== undefined ? question.says(input, ideal) : null
  const { answer, choices } = page.input as { answer?: string; choices?: Choice[] }
  const wrong = page.kind === 'choose-one' ? choices!.filter(choice => choice.id !== answer).map(choice => question!.says!(page.input, choice.id)) : []
  const all = page.kind === 'choose-many' ? [question!.says!(input, choices!.map(choice => choice.id))] : []
  const built = page.kind === 'build-from-tiles' ? everyLine(input as BuildFromTilesInput) : []
  return (line ? lineTrouble(line, right, [...wrong, ...all, ...built]) : null) ?? (graph ? graphTrouble(graph.plot, graph.answer, right, [...wrong, ...all, ...built]) : null)
}

/** What is wrong with a graph that draws what is typed, on this page. */
function typedFault({ before, kind, input: raw }: PageDoc, lessonTypes: LessonTypes): { message: string; fix: string } | null {
  const plot = before?.map(part => ('plot' in part ? GraphShown.parse(part.plot) : null)).find(one => one && drawsAnswer(one))
  if (!plot) return null
  const { input, question } = lessonTypes.get(kind) ?? {}
  const read = input?.safeParse(raw)
  if (!read?.success) return null
  const ideal = question?.soFar && (question.rightAnswer?.(read.data) ?? question.reveal?.(read.data, question.begin(read.data)))
  return typedTrouble(plot, ideal === undefined ? undefined : question!.soFar!(read.data, ideal))
}

/** What the picture above would show falsely, or cannot show, of what the answers claim. */
function falseClaim(page: PageDoc): string | null {
  if (page.kind !== 'choose-one') return null
  const { answer, choices } = page.input as { answer: string; choices: Choice[] }
  if (!choices.some(choice => choice.shows)) return null
  const chart = page.before?.map(part => ('figure' in part && part.figure.type === 'bars' ? part.figure : null)).find(Boolean)
  if (!chart && page.before?.some(part => 'plot' in part && part.answer)) return null
  const line = page.before?.map(part => ('figure' in part && part.figure.type === 'number-line' ? part.figure : null)).find(Boolean)
  if (line) {
    const lost = choices.find(choice => choice.shows && !line.marks.some(mark => mark.name === choice.shows))
    return lost ? `"${lost.shows}" is not a place with a name on this line. Its places are ${line.marks.map(mark => mark.name).join(', ') || 'none'}.` : null
  }
  if (!chart) return 'An answer has "shows", and there is no bar chart, number line or answering graph above to draw it into.'
  return claimTrouble(chart.bars, choices.find(choice => choice.id === answer)?.shows, choices.filter(choice => choice.id !== answer).map(choice => choice.shows))
}

/** Maths with no $ signs round it, which is shown as it is typed and not drawn. */
const mathsAsText = (said: string) => pieces(said).some(piece => piece.kind === 'words' && /\\[a-z]{2,}|[\^_]\{/i.test(piece.body))

function pageProblems(page: PageDoc, lessonTypes: LessonTypes, opening = false): { code: Code; field: string; message: string; fix?: string }[] {
  const input = page.input as Record<string, any>
  const found: { code: Code; field: string; message: string; fix?: string }[] = certainFaults(page)
  if (page.kind === 'introduction') {
    const long = wordCount(introductionText(page.input as IntroductionInput)), { least, most } = INTRODUCTION_WORDS
    if (long < least) found.push({ code: 'introduction-short', field: 'input', message: `This introduction is ${long} words, and ${least} is the least. Somebody new to the subject would not know yet what it is.` })
    if (long > most) found.push({ code: 'introduction-long', field: 'input', message: `This introduction is ${long} words, and ${most} is the most anybody listens to.` })
    return found
  }
  if (isReading(page)) {
    // Somebody's own writing may be about anything. An explanation is held to what a text page is held to.
    if (page.kind === 'passage' && (input.author || input.source || input.form === 'poem')) return found
    const parts = page.kind === 'text' ? input.parts as TextPart[] | undefined : undefined
    const field = page.kind === 'passage' ? 'text' : parts ? 'parts' : 'body'
    const body = page.kind === 'passage' ? String(input.text ?? '') : saysOf(input)
    parts?.forEach(({ on, nth }, n) => {
      const trouble = on === undefined ? null : partTrouble(page, { on, nth })
      if (trouble) found.push({ code: 'part-not-there', field: `parts[${n}].on`, message: trouble })
    })
    const long = wordCount(body)
    if (parts && long > PARTS_WORDS) found.push({ code: 'parts-long', field, message: `These parts are ${long} words, and ${PARTS_WORDS} is the most.` })
    if (page.kind === 'text' && !parts && long > TELLING.everMost) found.push({ code: 'reading-long', field: 'body', message: `This is ${long} words to read, and ${TELLING.everMost} is the most.` })
    if (!opening && ABOUT_THE_COURSE.test(body)) found.push({ code: 'about-the-course', field, message: 'This talks about the course instead of the subject.' })
    if (SENDS_AWAY.test(body)) found.push({ code: 'sends-away', field, message: 'This sends the learner out of the lesson to work somewhere else.' })
    return found
  }
  const prompt = String(input.prompt ?? '')
  for (const [i, part] of (page.before ?? []).entries()) if ('figure' in part && part.figure.type === 'drawing') for (const { path, message, fix } of drawingFaults(part.figure, undefined, [], [i, 'figure'])) found.push({ code: 'drawing-wrong', field: 'before', message: `${path.slice(2).join('.')}: ${message}`, fix })
  const shown = falsePicture(page, lessonTypes)
  if (shown) found.push({ code: 'picture-false', field: 'before', message: shown })
  const typed = typedFault(page, lessonTypes)
  if (typed) found.push({ code: 'picture-false', field: 'before', ...typed })
  const claimed = falseClaim(page)
  if (claimed) found.push({ code: 'picture-claim', field: 'choices', message: claimed })
  if (ABOUT_THE_TEXT.test(prompt)) found.push({ code: 'asks-about-the-text', field: 'prompt', message: 'This asks what the course said, not whether the learner understands.' })

  else if (!opening && ABOUT_THE_COURSE.test(prompt)) found.push({ code: 'about-the-course', field: 'prompt', message: 'This is about the course, not the subject.' })
  if (page.kind !== 'read-code' && page.kind !== 'write-code' && !page.before?.length && !input.language && ASKS_ABOUT_CODE.test(prompt) && !SHOWS_CODE.test(prompt)) found.push({ code: 'code-not-shown', field: 'prompt', message: 'This asks about code that is not on the page.' })
  if (/```/.test(prompt)) found.push({ code: 'fence-in-question', field: 'prompt', message: 'This question holds a fence, and the learner sees the marks instead of the program.' })
  if ((page.kind === 'solution' || page.kind === 'problem') && page.before?.length) found.push({ code: 'before-not-shown', field: 'before', message: `A "${page.kind}" page has no room for "before", so the learner never sees it.` })
  const heavy = page.kind === 'read-code' ? 0 : wordCount(saidIn(page))
  if (heavy > ASKING_WORDS) found.push({ code: 'page-heavy', field: 'prompt', message: `This page is ${heavy} words to read before answering, and ${ASKING_WORDS} is the most.` })

  const back = pointsBack(page)
  if (back) found.push({ code: 'not-on-the-page', field: 'prompt', message: `"${back}" points to something the learner can no longer see.` })
  else if (page.kind !== 'plot' && !page.before?.length && FROM_BEFORE.test(prompt)) found.push({ code: 'not-on-the-page', field: 'prompt', message: 'This asks about something from an earlier page, and it is not on this one.' })

  if ((page.kind === 'choose-one' || page.kind === 'keypad') && onlyPress(prompt, answerOf(page))) found.push({ code: 'only-press', field: 'prompt', message: `This tells them to press "${answerOf(page)}", and that is the answer.` })
  else if ((page.kind === 'choose-one' || page.kind === 'keypad') && toldAbove(page)) found.push({ code: 'told-above', field: 'before', message: `"${answerOf(page)}" already stands above the question.` })
  if (page.kind === 'choose-one' || page.kind === 'choose-many') {
    const right = new Set<string>(page.kind === 'choose-one' ? [input.answer] : input.answers)
    const choices = input.choices as Choice[]
    const silent = choices.filter(choice => !right.has(choice.id) && !choice.hint?.trim() && !choice.graph)
    // The page's own hint answers for every wrong choice without one.
    if (silent.length && !String(input.hint ?? '').trim()) found.push({ code: 'silent-mistake', field: 'choices', message: `${silent.map(c => `"${c.label}"`).join(', ')} ${silent.length === 1 ? 'is' : 'are'} wrong, and nothing tells the learner why.` })
    const ends = choices.map(choice => /^\W*\d[\d.,/]*(.*)$/.exec(String(choice.label ?? '').trim())?.[1]!.trim())
    if (ends.every(end => end !== undefined) && ends.some(end => !end) && ends.some(end => /^[\p{L}%°]/u.test(end ?? ''))) found.push({ code: 'answers-unalike', field: 'choices', message: 'Some answers are only a number and others have a word after it, so one stands out before it is thought about.' })
    if (page.kind === 'choose-one') {
      const answer = choices.find(choice => right.has(choice.id))!.label
      // Every page is worked from what stands on it, so a hint may point at a word or number that is there. With two
      // choices the other one is plain anyway.
      const seen = words([prompt, ...(page.before ?? []).map(part => JSON.stringify(part))].join(' '))
      // "The check gives True or False" names every answer, and so gives none away.
      const namesAll = (hint: string, own: Choice) => choices.some(other => other !== own && !right.has(other.id) && words(hint).includes(words(other.label)))
      const told = answer.length < SHORT_ANSWER ? [] : choices.filter(choice => !right.has(choice.id) && choice.hint && words(choice.hint).includes(words(answer)) && !namesAll(choice.hint, choice))
      if (told.length && choices.length > 2 && !seen.includes(words(answer))) found.push({ code: 'hint-gives-answer', field: 'choices', message: `The ${told.length > 1 ? 'hints' : 'hint'} for ${told.map(c => `"${c.label}"`).join(' and ')} ${told.length > 1 ? 'say' : 'says'} the right answer, "${answer}".` })
    }
  }
  if ((page.kind === 'keypad' || page.kind === 'build-from-tiles' || page.kind === 'fill-gaps' || (page.kind === 'run-code' && !input.holes?.length)) && !input.mistakes?.length) found.push({ code: 'silent-mistake', field: 'mistakes', message: 'A learner who gets this wrong is told nothing about their mistake.' })
  const given = givenAway(page)
  if (given) found.push({ code: 'reply-gives-answer', field: given.field, message: `This is said before they are right, and it holds ${given.value}, a number they have to find.` })
  if (page.kind === 'match-pairs') {
    const told = (input.pairs as { left: string; right: string; hint?: string }[]).filter(({ right, hint }) => right.length >= SHORT_ANSWER && hint && words(hint).includes(words(right)) && !words(prompt).includes(words(right)))
    if (told.length) found.push({ code: 'hint-gives-answer', field: 'pairs', message: `The ${told.length > 1 ? 'hints' : 'hint'} for ${told.map(pair => `"${pair.left}"`).join(' and ')} ${told.length > 1 ? 'name' : 'names'} the right partner.` })
  }
  const raw = page.kind === 'fill-gaps' && !input.language ? [...input.answers, ...input.extra ?? [], ...(input.instead ?? []).flat()].find(mathsAsText) : undefined
  if (raw !== undefined) found.push({ code: 'maths-as-text', field: 'answers', message: `The learner sees "${raw}" on its tile as it is typed, signs and all.` })
  if (lessonTypes.get(page.kind)?.warnWithoutWhy && !String(input.why ?? '').trim()) {
    found.push({ code: 'no-reason', field: 'why', message: 'The learner answers and is never told why it is right.' })
  }
  return found
}

const typedNumber = (said: unknown) => Number(String(said || NaN).replace('\u2212', '-'))
/** The numbers a page asks them to find. One Syntax worked out counts from 10, as a small one is in many replies. 0 and 1 are in too many sentences to tell. */
function wanted(page: PageDoc): number[] {
  const input = page.input as Record<string, any>
  const numbers: unknown[] = page.kind === 'keypad' ? [typedNumber(input.sameAs), ...[typedNumber(Array.isArray(input.worked?.shown) ? input.worked.shown.join('') : '')].filter(n => Math.abs(n) >= 10 || !Number.isInteger(n))]
    : page.kind === 'plot' ? (input.goal?.all ?? []).map((condition: { equals?: number }) => condition.equals)
    : page.kind === 'maths-simulation' ? Object.entries(input.goal ?? {}).filter(([key, value]) => input.set?.[key] !== value).map(([, value]) => value)
    : []
  return [...new Set(numbers.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) > 1))]
}
/** "3" stands in "(x - 3)" and "= 3", not in "-3", "13" or "3.5". "-4" stands only with its sign on. */
const holds = (text: string, value: number) => {
  const digits = String(Math.abs(value)).replace('.', '\\.')
  return new RegExp(value < 0 ? `(?<![\\d.])[-\u2212]${digits}(?!\\d|\\.\\d)` : `(?<![\\d.\\-\u2212])${digits}(?!\\d|\\.\\d)`).test(text)
}
/** The number a question wants, of 10 or more, that a text before it already says, unless the question shows it too. */
export function answerIn(text: string, question: PageDoc | undefined): number | undefined {
  if (!question) return undefined
  const asked = `${String((question.input as { prompt?: unknown })?.prompt ?? '')} ${JSON.stringify(question.before ?? [])}`
  return wanted(question).find(n => Math.abs(n) >= 10 && holds(text, n) && !holds(asked, n))
}
/** A hint, a step or a reply to a mistake that holds a number they have to find, unless the question shows it too. A
 *  reply may say back the number the learner typed. */
export function givenAway(page: PageDoc): { field: string; value: number } | undefined {
  const input = page.input as Record<string, any>
  const numbers = wanted(page)
  if (!numbers.length) return undefined
  const asked = `${String(input.prompt ?? '')} ${JSON.stringify(page.before ?? [])}`
  const early: [field: string, said: unknown, typed?: unknown][] = [
    ['hint', input.hint],
    ...(page.kind === 'plot' ? [['wrong', input.wrong] as [string, unknown]] : []),
    ...(page.kind === 'maths-simulation' ? ((input.steps ?? []) as unknown[]).map((step, n) => [`steps[${n}]`, step] as [string, unknown]) : []),
    ...(page.kind === 'keypad' ? ((input.mistakes ?? []) as { say?: string; entry?: string }[]).map((mistake, n) => [`mistakes[${n}].say`, mistake.say, mistake.entry] as [string, unknown, unknown]) : []),
  ]
  for (const [field, said, typed] of early) {
    if (typeof said !== 'string') continue
    const value = numbers.find(n => holds(said, n) && !holds(asked, n) && Number(String(typed ?? '').replace('\u2212', '-')) !== n)
    if (value !== undefined) return { field, value }
  }
  return undefined
}

const LISTS_SUBJECTS = /\S, .+ (?:and|&) \S/i
export const NUMBERED = /^(?:(?:lesson|part|chapter|unit|module) )?\d+ ?[.:·)–-] +(?=\S)/i
/** Several subjects under one name, like "Operators, Strings and Logic". */
export const isCrowdedName = (name: string) => LISTS_SUBJECTS.test(name)

const showsCode = (page: PageDoc) => page.kind === 'read-code' || page.kind === 'write-code' || !!(page.input as { language?: unknown }).language
  || !!page.before?.some(part => 'figure' in part && (part.figure.type === 'code' || part.figure.type === 'program')) || /```/.test(String((page.input as { body?: unknown }).body ?? ''))
export const CODE_TASKS = ['fill-gaps', 'run-code', 'write-code', 'workspace', 'drive-rover', 'logic-gates']
export const worksWithCode = (page: PageDoc) => CODE_TASKS.includes(page.kind) ||
  (page.kind === 'keypad' && page.before?.some(part => 'figure' in part && (part.figure?.type === 'code' || part.figure?.type === 'program')))

/** What is wrong when a lesson goes the same way as three before it. */

/** What only a new lesson is held to, so a small change to somebody's own lesson is never refused for it. */
const NEW_LESSON = new Set<string>(['only-picks', 'crowded-name'])
function newLessonProblems(lesson: LessonDoc, earlier: readonly LessonDoc[], offers: Offers): { code: Code; page?: number; message: string }[] {
  const { pages, name } = lesson
  const found: { code: Code; page?: number; message: string }[] = []
  if (isCrowdedName(name) || NUMBERED.test(name)) found.push({ code: 'crowded-name', message: `"${name}" is a ${NUMBERED.test(name) ? 'numbered heading' : 'list of subjects'}, not a lesson.` })
  if (pages.filter(showsCode).length >= 2 && !pages.some(worksWithCode) && (offers.get('fill-gaps') || offers.get('run-code') || offers.get('write-code'))) found.push({ code: 'only-picks', message: 'This lesson shows code but never asks the learner to trace, change or write it.' })
  return found
}

function lessonProblems(lesson: LessonDoc, offers: Offers, opening = false): { code: Code; page?: number; message: string }[] {
  const { pages } = lesson
  const found: { code: Code; page?: number; message: string }[] = []
  // The introduction is heard before anything is asked, so it starts no run of reading.
  const written = pages.filter(page => !isLearnPage(page) && page.kind !== 'introduction')
  const reading = written.filter(isReading).length
  for (const { page, message } of lostMarks(lesson)) found.push({ code: 'mark-not-there', page, message })
  const doing = pages.filter(page => !isReading(page) && page.kind !== 'read-code')
  pages.forEach((page, i) => {
    const at = written.indexOf(page)
    if (at >= READING_RUN && written.slice(at - READING_RUN, at + 1).every(isReading)) found.push({ code: 'reading-run', page: i, message: `This is page ${READING_RUN + 1} of reading in a row.` })
    // A page that names the idea often stands between, and the same question after it is still the same question.
    const asked = pages.slice(Math.max(0, i - 2), i).reverse().find(one => askedTwice(one, page))
    if (asked) found.push({ code: 'asked-twice', page: i, message: `This asks what the page ${asked === pages[i - 1] ? '' : 'but one '}before it asked, and the learner has just done that.` })
    else if (askedAgain(pages.slice(0, i), page)) found.push({ code: 'asked-twice', page: i, message: `This asks the same a ${TIMES_ASKED + 1}th time, with other numbers.` })
  })
  if (pages.length >= 3 && !doing.length) found.push({ code: 'nothing-to-do', message: `"${lesson.name}" has ${pages.length} pages and nothing for the learner to do.` })
  else if (!opening && pages.length >= 4 && reading / pages.length > READING_SHARE) found.push({ code: 'reading-most', message: `${reading} of the ${pages.length} pages of "${lesson.name}" are only for reading.` })
  if (!somethingToMake(offers)) return found
  if (doing.length >= 4 && doing.every(page => page.kind === 'choose-one')) found.push({ code: 'one-kind-only', message: `All ${doing.length} questions in "${lesson.name}" are choose-one.` })
  else if (doing.length >= 4 && doing.every(page => ONLY_CHOOSING.has(page.kind))) found.push({ code: 'only-choosing', message: `The learner only picks answers in "${lesson.name}".` })
  return found
}

/** Every reason this course would be poor to learn from. The course has passed checkCourse. */
export function craftProblems(course: Pick<CourseDoc, 'lessons'>, lessonTypes: LessonTypes, offers: Offers = ALL_OFFERED): Problem[] {
  const problem = (at: string, code: Code, message: string, fix: string = craftFixes[code]): Problem => ({ at, code, message, fix: wordsFor(fix, offers) })
  return course.lessons.flatMap((lesson, li) => [
    ...[...newLessonProblems(lesson, course.lessons.slice(0, li), offers), ...lessonProblems(lesson, offers, li === 0)].map(({ code, page, message }) => problem(`lessons[${li}]${page === undefined ? '' : `.pages[${page}]`}`, code, message)),
    ...lesson.pages.flatMap((page, pi) => {
      const gate = gateOf(page)
      if (!gate && offers.get(page.kind)) return []
      const found = problem(`lessons[${li}].pages[${pi}]`, 'kind-not-offered', `New pages are not made as ${gate?.what ?? page.kind}.`, gate && `Use ${gate.instead} instead.`)
      return [found.fix ? found : { ...found, fix: wordsFor(craftFixes['kind-not-offered'], offers) }]
    }),
    ...lesson.pages.flatMap((page, pi) => judgedOn(page).map(({ field, words }) => problem(`lessons[${li}].pages[${pi}].${field}`, 'judges-learner', `"${words}" guesses what the learner knows, or says how hard it is.`))),
    ...lesson.pages.flatMap((page, pi) => pageProblems(page, lessonTypes, li === 0).map(({ code, field, message, fix }) => problem(`lessons[${li}].pages[${pi}].${field === 'before' ? field : `input.${field}`}`, code, message, fix))),
  ])
}

/** The new reasons an edit brings, by lesson and page rather than position, so old ones never block an edit. */
export function craftProblemsAdded(before: CourseDoc, after: CourseDoc, lessonTypes: LessonTypes, offers: Offers = ALL_OFFERED): Problem[] {
  const keyOf = (course: CourseDoc, { at, code, message }: Problem) => {
    const [, li, pi] = /^lessons\[(\d+)\](?:\.pages\[(\d+)\])?/.exec(at)!
    const lesson = course.lessons[Number(li)]!
    // Turning an old page into another unfinished one is new, so what it would be made as counts too.
    return `${lesson.id}/${pi === undefined ? '' : lesson.pages[Number(pi)]!.id} ${code}${code === 'kind-not-offered' ? message : ''}`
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
  const had = new Set(before.lessons.map(lesson => lesson.id))
  const ofOld = ({ at, code }: Problem) => NEW_LESSON.has(code) && had.has(after.lessons[Number(/\d+/.exec(at)![0])]!.id)
  const known = new Set(craftProblems(before, lessonTypes, offers).map(problem => keyOf(before, problem)))
  return craftProblems(after, lessonTypes, offers).filter(problem => !known.has(keyOf(after, problem)) && !ofOld(problem) && !better(problem))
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
