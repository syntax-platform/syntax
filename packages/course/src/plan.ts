// The rules a course made by an AI is held to: what its plan must say, how a page that is nearly right is put right, and
// what makes a lesson worth taking. What the AI is told while it writes is the MCP's (packages/mcp/src/teach.ts).
import { z } from 'zod'
import { onlyAsks, onlyPoints, repliesIn, saidAgain } from './certain.js'
import { CODE_TASKS, worksWithCode, craftFixes, isCrowdedName, isReading, LEARN_TITLE, NUMBERED } from './craft.js'
export { LEARN_TITLE }
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import { EXAMPLE_LESSONS } from './example-lessons.js'
import { graphsWritten } from './figures/graph-answers.js'
import { goalSaid, poorToTry, resultGoal, slidesTo, widened } from './lesson-types/change-and-see.js'
import { simulationsOfKind } from './lesson-types/simulations.js'
import { solutionTidied } from './lesson-types/solution-sent.js'
import { mendedPuzzle, withoutClues } from './lesson-types/solve-clues.js'
import type { LessonTypes } from './lesson-types.js'
import { isLevel, LEVELS, type Level } from './level.js'
import { courseNameProblem } from './names.js'
import { dollarsSaid, hasCode, moneySaid } from './money.js'
import { closedType, type OpenSubject } from './course-types.js'
import { linesNotDrawn, linesPutRight } from './figures/lines-drawn.js'
import { shelfOf, subtypeIn, subtypeOf } from './subjects.js'
import { lookFor } from './icons.js'
import { EXPERIENCES, LENGTH, lengthProblems, LENGTHS, type Length } from './first-questions.js'
import { GOES_ON_FIELDS } from './goes-on.js'
import { LESSON_TYPES } from './lesson-types/subjects.js'
import { ALL_OFFERED, ALONE, somethingToMake, wordsFor, type Offers } from './offered.js'
import { WORK_LANGUAGES } from './languages/index.js'
import { readTeach } from './parts/workspace/teach.js'
import { findAll } from './parts/core/code.js'
import { RUN_LANGUAGES, valuesIn } from './parts/write-code/declaration.js'
import type { Problem } from './problems.js'
import { equationsInWords } from './parts/core/steps.js'
import { askedOn, askedTooLong, QUESTION, questionJoined } from './question.js'
import { inEnglish, proseOf, saidIn, TELLING, wordCount } from './said.js'
import { codeMended } from './code-mend.js'
import { mendsLine, repliesOn, withoutNextStep } from './replies.js'
import { readMaths, valueAt } from './work/maths.js'
import { equationIn, MOVE_SAID, movesOn, type Move } from './work/moves.js'
import { methodFor, workedExample } from './work/worked.js'

export { EXAMPLE_LESSONS }
export * from './example-pages.js'
export { subjectWords } from './names.js'
export { pictureAsk } from './icons.js'
export { stumbles } from './voice.js'

/** The most lessons in one plan. A bigger subject is made a part at a time, so each part is good. */
export const PLAN_LESSONS = 8
export const LESSON_PAGES = { least: 3, most: 14 } as const
/** The most letters in the line a course shows in the Library. The goal is for the AI, and stays long. */
export const DESCRIPTION_LETTERS = 90
/** The first lesson of a new course: a worked example and a first try. */
export const OPENING_PAGES = { least: 2, most: 16 } as const
const WORDS_A_LESSON = 5
const LESSON_WORDS = 750
/** The most words on a page that asks, choices included. */
const ASKING_WORDS = 90

/** The levels of a school, whose courses start from what the grade before taught. */
const SCHOOL: readonly Level[] = ['middle-school', 'high-school']
/** A lesson's pages, one step each. */
export const PAGE_STEPS = { least: 3, most: 9 } as const
/** How a page hands a thing over: it is done in front of them, then one step of it is theirs, then all of it. */
export const WAYS = ['shown', 'together', 'alone'] as const
const thing = z.string().trim().min(1).max(80)
export const PlannedStep = z.object({
  do: z.string().trim().min(1).max(240),
  way: z.enum(WAYS),
  teaches: thing,
  uses: z.array(thing).max(4).default([]),
  because: z.string().trim().min(1).max(200),
})
export type PlannedStep = z.infer<typeof PlannedStep>
export const PlannedWord = z.object({ word: z.string().trim().min(1).max(60), means: z.string().trim().min(1).max(240) })
export type PlannedWord = z.infer<typeof PlannedWord>
export const PlannedLesson = z.object({
  name: z.string().trim().min(1).max(80),
  can: z.string().trim().min(1).max(200),
  asks: z.string().trim().max(200).optional(),
  adds: z.string().trim().max(200).optional(),
  steps: z.array(PlannedStep).min(PAGE_STEPS.least).max(PAGE_STEPS.most).optional(),
  by: z.string().trim().max(300).optional().describe('Lesson type first, then what they do.'),
  words: z.array(PlannedWord).max(12).default([]).describe('New words, with meanings.'),
  trap: z.string().trim().max(240).optional().describe('Likely error and the result it gives.'),
  source: z.string().trim().max(300).optional(),
})
export const PlanInput = z.object({
  subject: z.string().trim().toLowerCase().min(1).max(40).describe('One of the open subjects. A course that exists may be of another.'),
  topic: z.string().trim().min(1).max(160).describe('Specific topic.'),
  subtype: z.string().max(40).optional().describe('Only when one truly fits, like Algebra or Python.'),
  level: z.enum(LEVELS).optional().describe('Use the learner’s starting point.'),
  learner: z.string().trim().min(1).max(300).describe('Who, and what goes wrong, in their words.'),
  request: z.enum(['ready', 'open', 'school']).optional().describe('ready if enough is known or already asked, open if the goal is unclear, school if the task is missing.'),
  experience: z.enum([...EXPERIENCES, 'unsaid'] as const).optional().describe('What they said they know.'),
  length: z.enum(LENGTHS).optional().describe('What they said.'),
  key: z.string().max(80).optional().describe('From the last answer.'),
  name: z.string().trim().min(1).max(80).optional(),
  picture: z.string().trim().min(1).max(80).optional(),
  goal: z.string().trim().min(20).max(280).optional().describe('Final independent task.'),
  job: z.string().trim().min(10).max(200).optional(),
  from: z.string().trim().min(10).max(300).optional(),
  description: z.string().trim().optional(),
  learn: z.array(z.string().trim().min(1).max(300)).max(6).optional().describe('What they will learn, as agreed.'),
  knows: z.array(z.string().max(60)).max(40).optional().describe('Words they know already.'),
  lessons: z.array(PlannedLesson).optional(),
  unit: z.string().trim().min(1).max(120).optional().describe('Requested nextUnit.'),
  units: z.array(z.string().trim().min(1).max(120)).max(60).optional().describe('Required units after this one.'),
  later: z.array(z.string().max(80)).max(12).optional().describe('Optional extensions.'),
})
export type PlanInput = z.infer<typeof PlanInput>

export interface Plan {
  subject: string
  topic: string
  subtype?: string
  /** A plan from before levels has none. */
  level?: Level
  learner: string
  /** The one the person chose. A plan for lessons added to a finished course has none. */
  length?: Length
  name: string
  /** An icon's name, or the words an AI said instead. */
  picture?: string
  goal: string
  /** The one thing the course builds or works out, which each lesson adds to. A plan from before has none. */
  job?: string
  /** What they are taken to know already, which no page explains again. */
  from?: string
  /** The line the Library shows. A plan kept before it was asked for has none. */
  description?: string
  /** What they will learn, as the person agreed to it. Syntax makes the course's page of it. A plan from before has none. */
  learn?: string[]
  knows: string[]
  unit?: string
  units?: string[]
  later: string[]
  lessons: (z.infer<typeof PlannedLesson> & { id: string; /** One idea a told page, in a plan from before "steps". The oldest have one string. */ teach?: string | string[]; /** In a plan from before "adds". */ harder?: string })[]
  /** Refused lessons, by id, so that mending one takes only its changed pages. */
  drafts?: Record<string, { pages: Record<string, unknown>[]; words: PlannedWord[]; /** The pages its refusal named. */ refused?: number[]; /** Every code it was refused for so far. */ raised?: string[]; problems?: Problem[]; /** Pages a learner could not finish, left out of the lesson, with what is wrong. */ aside?: { at: number; page: Record<string, unknown>; problems: string[] }[]; /** The last pages sent for it, to replay. */ sent?: unknown[]; /** Its explanations are in the second look: the lesson as it was right, the tries so far, and what is left on each page. */ look?: { right: Record<string, unknown>[]; tries: number; left?: Record<string, string[]> } }>
}


/** Clue puzzles are a subject of their own, whatever they are sent as, and not open yet. */
const CLUE_PUZZLES = /\b(?:(?:logic|clue|deduction|ordering) (?:puzzles?|grids?|problems?)|riddles?|clues|deduction)\b/i
const PROVED = /gates?|circuits?|formal|symbolic|proposition|predicate|boolean|truth|proofs?|program|fallac|argument/i
export const isCluePuzzle = (subject: string, topic: string) =>
  (subject === 'maths' || subject === 'other') && (CLUE_PUZZLES.test(topic) || (/\blogic(?:al)?\b/i.test(topic) && !PROVED.test(topic)))

/** Why a new course cannot be planned, or null. */
export const closedPlan = ({ subject, topic }: Pick<PlanInput, 'subject' | 'topic'>, open: readonly OpenSubject[]) =>
  closedType(isCluePuzzle(subject, topic) ? 'Puzzles' : subject, topic, open)

const SAYS_LEVEL: [Level, RegExp][] = [
  ['university', /\b(?:universit\w*|college|undergrad\w*|bachelor\w*|master'?s|phd|degree)\b/i],
  ['high-school', /\b(?:high[- ]school\w*|secondary school|gcses?|a-?levels?|ap (?:calculus|physics|chemistry|biology|statistics|history)|sat|(?:9|1[0-2])th[- ]grade\w*|grade (?:9|1[0-2]))\b/i],
  ['middle-school', /\b(?:middle[- ]school\w*|junior high|[6-8]th[- ]grade\w*|grade [6-8])\b/i],
  ['elementary', /\b(?:elementary|primary school|(?:1st|2nd|3rd|4th|5th)[- ]grade\w*|grade [1-5]|kids?|child(?:ren)?)\b/i],
  ['professional', /\b(?:professional\w*|at work|(?:for|in) (?:my|their|his|her|a) (?:job|work)|on the job|certifi\w+)\b/i],
  ['advanced', /\badvanced\b/i], ['intermediate', /\bintermediate\b/i],
]
/** The level of a course whose AI did not say one: the one its key was given for, what it says of the learner, or the
 *  usual one. */
export function levelOf({ subject, level, key = '', learner = '' }: Pick<PlanInput, 'subject'> & { level?: Level; key?: string; learner?: string }): Level {
  if (level) return level
  const given = key.slice(subject.length + 1).replace(/-[^-]+$/, '')
  if (isLevel(given)) return given
  const years = Number(/\b(\d{1,2})[- ]years?[- ]olds?\b/i.exec(learner)?.[1])
  if (years && years < 19) return years < 11 ? 'elementary' : years < 14 ? 'middle-school' : 'high-school'
  return SAYS_LEVEL.find(([, said]) => said.test(learner))?.[0] ?? (['maths', 'science', 'history', 'writing'].includes(subject) ? 'high-school' : 'beginner')
}

type CourseTopic = Pick<PlanInput, 'subject' | 'topic' | 'unit' | 'subtype'>
const languages = {
  python: /\bpython(?:3)?\b/i,
  java: /\bjava\b/i,
  javascript: /\b(?:javascript|js|node\.js)\b/i,
  typescript: /\b(?:typescript|ts)\b/i,
  html: /\b(?:html|css|web pages?|web design)\b/i,
  other: /\b(?:sql|ruby|rust|swift|kotlin|php|lua)\b|\bC(?:\+\+|#)/i,
}
export function codeTopic(plan: CourseTopic) {
  for (const text of [plan.unit, plan.topic, plan.subtype]) {
    if (text && Object.values(languages).some(pattern => pattern.test(text))) return text
  }
  return ''
}
export const workIn = (topic: string) => WORK_LANGUAGES.filter(name => languages[name].test(topic))
export const writeIn = (topic: string) => RUN_LANGUAGES.filter(name => languages[name].test(topic))
export function runsHere(kind: string, subject: string, topic: string, language?: string) {
  const supports = (names: readonly string[]) => subject === 'coding' && (language ? names.includes(language) : names.length > 0)
  if (kind === 'workspace') return supports(workIn(topic))
  if (kind === 'write-code') return supports(writeIn(topic))
  if (kind === 'run-code' || kind === 'drive-rover') return subject === 'coding' && languages.python.test(topic)
  return true
}

function languageProblem(at: string, plan: CourseTopic, kind: string, offers: Offers, language?: string): Problem | undefined {
  const topic = codeTopic(plan)
  if (plan.subject !== 'coding' || !topic || runsHere(kind, plan.subject, topic, language)) return
  const valid = ['text', 'write-code', 'workspace'].filter(name => offers.get(name) && runsHere(name, plan.subject, topic))
  return {
    at, code: 'wrong-language',
    message: `"${topic}" cannot use ${kind}${language ? ` in ${language}` : ''}.`,
    fix: `Choose ${valid.join(' or ')} for this topic. Match the program to the language being taught.`,
  }
}
/** The lesson types a plan says a lesson is learned by: "plot or change-and-see: ..." names two, and either will do. */
export const namedBy = (lesson: { by?: string } | undefined) =>
  [...(lesson?.by ?? '').split(':')[0]!.matchAll(/[a-z]+(?:-[a-z]+)*/g)].map(([kind]) => kind).filter(kind => Object.hasOwn(LESSON_TYPES, kind) && kind !== 'text' && kind !== 'problem')
const learnedBy = (lesson: { by?: string } | undefined, offers: Offers) => namedBy(lesson).filter(kind => offers.get(kind))

/** Its one page is the whole lesson. A plan that names other lesson types beside it has more to show than one page holds. */
export const standsAlone = (lesson: { by?: string } | undefined, offers: Offers) => {
  const kinds = learnedBy(lesson, offers)
  return kinds.length > 0 && kinds.every(kind => ALONE.includes(kind))
}
/** A workspace puts together what was taught before it. With several things to teach, the lesson is pages that show and
 *  ask for each of them, and it ends on a program they write. */
const inPages = (kinds: readonly string[], teach: readonly string[], about: CourseTopic, offers: Offers) => {
  const pages = kinds.filter(kind => !ALONE.includes(kind))
  if (pages.length === kinds.length || (!pages.length && teach.length < 2)) return kinds
  const program = ['read-code', 'run-code', 'write-code'].filter(kind => offers.get(kind) && runsHere(kind, about.subject, codeTopic(about)))
  return pages.length ? pages : program.includes('write-code') ? program : kinds
}

export const slug = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '')

const EMPTY_NAME = /^(?:(?:course )?(?:introduction|intro|overview|conclusion|summary|recap|review|basics|getting started|welcome|wrap[- ]?up)(?: (?:to|of)\b.*)?|why learn .*|about (?:this|the) course)$/i
const CANNOT_WATCH = /^(?:understand|know|learn|be (?:aware|familiar)|appreciate|get to know|explore|discover|study|see what)\b/i

export const planFixes = {
  'plan-too-long': `Keep the first ${PLAN_LESSONS} at most, and put the rest in "units" in teaching order. Keep the goal of the whole course.`,
  'plan-empty': 'Add it, as the first answer showed.',
  'plan-learn': 'Send "learn": the lines of what they will learn that you showed them, as they agreed to them. If you showed none, the ones you would have shown. Syntax makes the page of them.',
  'plan-learn-fits': 'Say it in one bullet a lesson, which together still make all of what they asked for, from its start to its end. Only what goes further than they asked waits in "later": tell the person so in one line.',
  'plan-description': `One short line, at most ${DESCRIPTION_LETTERS} letters: what they will be able to do, in words somebody who has not learned it yet understands. "Graph any quadratic, and find its highest or lowest point."`,
  'plan-name': '2 to 5 words, at most 32 letters, no colon, with the subject by its own word. Say what they will learn, with some life in it: "Repeating Code", "How Atoms Bond", "Graphs That Curve". Never a riddle.',
  'plan-empty-lesson': 'Leave it out, or name it after what the learner does in it. The first lesson already teaches something.',
  'plan-cannot-watch': 'Start with something you could watch them do: predict, build, find, solve, order, say, explain, choose.',
  'plan-crowded': `Split it. A lesson explains one thing and at most ${WORDS_A_LESSON} new words.`,
  'plan-no-trap': 'Send "trap": what people usually get wrong here, and the answer it gives them.',
  'plan-no-question': 'Send "asks": what a learner wonders after the first tries, as a question. For a lesson on ice: "Why does ice float when a stone sinks?"',
  'plan-no-page': 'Send "by": the lesson type they find it out on, and what they do there.',
  'plan-other-page': 'Start "by" with one of these, and what they do there: {asks}.',
  'plan-crowded-name': 'Say what it teaches, one thing: "Counting With range". If it holds several subjects, make each its own lesson.',
  'plan-same-name': 'Give each lesson a name of its own.',
  'plan-no-steps': `Send "steps" on every lesson: ${PAGE_STEPS.least} to ${PAGE_STEPS.most}, one a page, in order. Each is {"do", "way", "teaches", "uses", "because"}: {"do": "Show $y = (x - 2)^2 + 1$ and read its vertex, each step with its reason.", "way": "shown", "teaches": "vertex from vertex form", "uses": ["plotting a point"], "because": "They need to see it done once before any of it is theirs."}. Whatever a step uses, a step before it taught.`,
  'plan-uses-untaught': 'Add a step before it that teaches it: "shown", then "together". What the grade before taught too: never assume it.',
  'plan-no-from': 'Send "from": what the grade before taught that this course needs: "Grade 9: plotting points, slope, y = mx + b." Each of them is shown once and done together where it is first needed, and never said to be known.',
  'plan-goal-vague': 'Make "goal" a question their unit test would ask, with its numbers: "Write the equation of $y = x^2$ moved 3 left and 4 down."',
  'plan-no-job': 'Send "job": the one thing the whole course builds or works out, all of what they asked for, in one sentence from its start to where it stops: "A playlist app that shuffles the songs at random, plays them one after another, and stops after the last."',
} as const
type PlanCode = keyof typeof planFixes

/** The question a lesson answers, and its answer. An MCP from before has no field for the question, so it may open the answer. */
function questionOf({ asks = '', teach = [] }: { asks?: string; teach?: string | string[] }): { asks: string; teach: string[] } | null {
  const ideas = ideasOf(teach)
  if (/[?？؟]["'”’»)*_`]*$/.test(asks)) return { asks, teach: ideas }
  const [, opens, rest] = /^((?:[^.!。！]|[.!](?=\S))*?[?？؟]["'”’»)*_`]*)\s*(\S[\s\S]*)$/.exec(ideas[0] ?? '') ?? []
  return opens && rest ? { asks: opens, teach: [rest, ...ideas.slice(1)] } : null
}
/** What a lesson tells, one idea a told page. */
export const ideasOf = (teach: string | string[]) => (typeof teach === 'string' ? [teach] : teach)

/** Where each step of a plan got what it uses: the lesson and step that taught it, "known" for the words of `known`, or
 *  null when nothing before it did. `lacks` is what a step done alone still needs before it: "showed it", "did it together".
 *  The plan check refuses on it, and the trail of a course shows it. Steps kept as plain sentences have none. */
export function taughtBy(lessons: readonly { steps?: readonly (Partial<PlannedStep> | string)[] }[], known: readonly string[] = []) {
  const done: { what: string; way?: string; lesson: number; step: number }[] = []
  const knows = new Set(known.map(same))
  return lessons.map((lesson, n) => (lesson.steps ?? []).flatMap((step, k) => {
    if (typeof step === 'string' || !step.teaches) return []
    const uses = (step.uses ?? []).map(use => {
      const by = done.find(({ what }) => what === same(use))
      return { use, by: by ? { lesson: by.lesson, step: by.step } : knows.has(same(use)) ? ('known' as const) : null }
    })
    const had = (way: string) => done.some(({ what, way: how }) => what === same(step.teaches!) && how === way)
    const lacks = step.way === 'alone' ? [!had('shown') && 'showed it', !had('together') && 'did it together'].filter(Boolean) as string[] : []
    done.push({ what: same(step.teaches), way: step.way, lesson: n, step: k })
    return [{ at: k, step: step as PlannedStep, uses, lacks }]
  }))
}
/** A thing taught, as it is matched: "The Vertex" is "the vertex". */
const same = (thing: string) => thing.toLowerCase().replace(/\s+/g, ' ').trim()
const has = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?(?![\\p{L}\\p{N}])`, 'iu').test(text)

/** The plan ready to keep, or everything wrong with it. `taken`: ids of lessons the course already has. A poor course
 *  name never holds a plan back: it is kept, and `rename` says how to change it later. */
export function checkPlan(input: PlanInput, taken: readonly { id: string; name: string }[] = [], known: readonly string[] = [], offers: Offers = ALL_OFFERED, taught: readonly string[] = []): { ok: true; plan: Plan; rename?: string } | { ok: false; problems: Problem[] } {
  const problems: Problem[] = []
  const add = (at: string, code: PlanCode, message: string) => void problems.push({ at, code, message, fix: wordsFor(planFixes[code], offers) })
  const lessons = input.lessons ?? []
  for (const field of ['name', 'goal', 'lessons'] as const) if (!input[field]?.length) add(field, 'plan-empty', `This plan has no "${field}".`)
  if (input.length && lessons.length && (!taken.length || input.unit)) problems.push(...lengthProblems(input.length, lessons.length, input.units, !!input.unit))
  else if (lessons.length > PLAN_LESSONS) add('lessons', 'plan-too-long', `This plan has ${lessons.length} lessons.`)

  const poorName = input.name && !taken.length && courseNameProblem(input.name, input.topic)
  if (!taken.length && !input.description?.trim()) add('description', 'plan-description', 'This plan has no "description".')
  else if (!taken.length && input.description!.length > DESCRIPTION_LETTERS) add('description', 'plan-description', `"description" is ${input.description!.length} letters long.`)
  if (!taken.length && (input.learn?.length ?? 0) < 2) add('learn', 'plan-learn', 'This plan does not say what they will learn.')
  else if (!taken.length && input.length && LENGTH[input.length].parts === 1 && input.learn!.length > LENGTH[input.length].lessons[1]) {
    add('learn', 'plan-learn-fits', `${LENGTH[input.length].name} is ${LENGTH[input.length].lessons[1]} lessons at most, and "learn" promises ${input.learn!.length} things.`)
  }

  const ids = new Set(taken.map(lesson => lesson.id))
  const names = new Set(taken.map(lesson => lesson.name.toLowerCase()))
  // Words of the everyday kind are taught in a language course, so only the special ones of other subjects wait their turn.
  const waits = input.subject !== 'language'
  if (!taken.length && !input.job && lessons.some(one => one.steps?.length)) add('job', 'plan-no-job', 'This plan does not say what the course builds or works out.')
  // A school course starts from the grade before and ends on what its test asks. A chat from before sends no "job".
  if (!taken.length && input.job && SCHOOL.includes(levelOf(input))) {
    if (!input.from) add('from', 'plan-no-from', 'This plan does not say what they know already.')
    if (input.subject === 'maths' && input.goal && !/\d/.test(input.goal)) add('goal', 'plan-goal-vague', `"${input.goal}" is not a question with its numbers.`)
  }
  const trail = taughtBy(lessons, [...known, ...taught, ...input.knows ?? []])
  const planned = lessons.map((sent, n) => {
    const question = questionOf(sent)
    const lesson = { ...sent, ...question, name: sent.name.replace(NUMBERED, '') }
    // A chat from before cannot send them, and then no lesson has them.
    if (!lesson.steps?.length && (input.job || lessons.some(one => one.steps?.length))) add(`lessons[${n}].steps`, 'plan-no-steps', `"${lesson.name}" does not say its steps.`)
    for (const { at: k, uses } of trail[n] ?? []) {
      for (const { use } of uses.filter(({ by }) => !by)) add(`lessons[${n}].steps[${k}].uses`, 'plan-uses-untaught', `Step ${k + 1} of "${lesson.name}" uses "${use}", and no step before it teaches that.`)
    }
    if (isCrowdedName(lesson.name)) add(`lessons[${n}].name`, 'plan-crowded-name', `"${lesson.name}" is a list of subjects, not a lesson.`)
    const at = `lessons[${n}]`
    if (EMPTY_NAME.test(lesson.name)) add(`${at}.name`, 'plan-empty-lesson', `"${lesson.name}" teaches nothing yet.`)
    if (names.has(lesson.name.toLowerCase())) add(`${at}.name`, 'plan-same-name', `There is another lesson called "${lesson.name}".`)
    names.add(lesson.name.toLowerCase())
    if (CANNOT_WATCH.test(lesson.can)) add(`${at}.can`, 'plan-cannot-watch', `"${lesson.can}" cannot be seen happening.`)
    if (!lesson.trap) add(`${at}.trap`, 'plan-no-trap', `"${lesson.name}" does not say which mistake it catches.`)
    if (!question) add(`${at}.asks`, 'plan-no-question', `"${lesson.name}" does not say what the learner wonders.`)
    // An MCP from before cannot send it, and then no lesson has one.
    if (!lesson.by && lessons.some(one => one.by)) add(`${at}.by`, 'plan-no-page', `"${lesson.name}" does not say which page it is learned by.`)
    const others = namedBy(lesson)
    const available = learnedBy(lesson, offers)
    if (others.length && !available.length) add(`${at}.by`, 'plan-other-page', `New pages are not made as ${others[0]}.`)
    else if (input.subject === 'maths' && others.includes('logic-gates')) add(`${at}.by`, 'plan-other-page', 'Logic gates belong in computing.')
    const speaks = available.filter(kind => !languageProblem(`${at}.by`, input, kind, offers))
    const usable = inPages(speaks, lesson.steps ? [...new Set(lesson.steps.map(step => same(step.teaches)))] : lesson.teach ?? [], input, offers)
    if (available.length && !speaks.length) problems.push(languageProblem(`${at}.by`, input, available[0]!, offers)!)
    if (waits && lesson.words.length > WORDS_A_LESSON) add(`${at}.words`, 'plan-crowded', `"${lesson.name}" needs ${lesson.words.length} new words.`)
    let id = slug(lesson.name) || `lesson-${taken.length + n + 1}`
    for (let twin = 2; ids.has(id); twin++) id = `${slug(lesson.name).slice(0, 52)}-${twin}`
    ids.add(id)
    const by = usable.length && usable.join() !== others.join() ? lesson.by!.replace(/^[^:]*/, usable.join(' or ')) : lesson.by
    return { ...lesson, ...(by && { by }), id }
  })
  if (problems.length) return { ok: false, problems }
  return {
    ok: true,
    ...(poorName ? { rename: `${poorName} The plan is kept with it. To rename it, send the whole plan again with plan_course, this courseId and the new "name", before the first lesson. ${planFixes['plan-name']}` } : {}),
    plan: {
      subject: input.subject, topic: input.topic, ...(input.subtype ? { subtype: input.subtype } : {}), level: levelOf(input), learner: input.learner, name: input.name!, ...(input.picture ? { picture: input.picture } : {}), goal: input.goal!, ...(input.description ? { description: input.description } : {}), ...(input.learn?.length ? { learn: input.learn } : {}),
      ...(input.length ? { length: input.length } : {}),
      ...(input.unit ? { unit: input.unit } : {}), ...(input.units?.length ? { units: input.units } : {}),
      ...(input.job ? { job: input.job } : {}), ...(input.from ? { from: input.from } : {}),
      knows: [...new Set([...known, ...input.knows ?? []])], later: input.later ?? [], lessons: planned,
    },
  }
}

/** A course's subject says its subtype when one fits, else only its type. */
function subjectOf({ subject, subtype, topic }: Plan): string {
  const type = shelfOf(subject)
  if (type === 'Other') return subject === 'other' ? topic.slice(0, 40) : subject.replace(/(?:^|-)([a-z])/g, (_, letter: string) => ` ${letter.toUpperCase()}`).trim()
  return (shelfOf(subtype) === type && subtypeOf(subtype)) || subtypeIn(type, topic) || type
}
/** The course a plan starts, before its first lesson is written. */
export const courseOf = (plan: Plan, lessons: LessonDoc[]) => ({
  // A plan already under way may have been saved with a list of things.
  id: slug(plan.name) || 'course', name: plan.name, description: plan.description, ...lookFor({ ...plan, picture: [plan.picture].flat().join(' ') }),
  subject: subjectOf(plan), ...(plan.level ? { level: plan.level } : {}), lessons,
})

const SAYS_LEARN = /^what (?:you(?:'|’)ll|you will) learn/i
/** The first lesson of a course with the page of what it teaches, made from the lines the person agreed to: after the
 *  page that says what the subject is, in words or on a program, which a first try may come before, or first. A page the AI wrote of it gives way to this one. A lesson that is one
 *  workspace has no room for it. */
/** A line of what they will learn as it stands on the page: its first sentence, which a chat often follows with the
 *  answer, with no bold and no full stop. */
const learnLine = (line: string) => {
  const said = line.replace(/\*\*/g, '').replace(/^[-*•]\s*/, '').split(/(?<=[.!?])\s+(?=[A-Z])/)[0]!.replace(/[.]$/, '').trim()
  // A long line says its point first, and then an example or a second point, which may hold an answer.
  const [point] = said.split(/, (?=(?:and|like|using|so|such as|for example|with)\b)/)
  return wordCount(said) > LEARN_WORDS && wordCount(point!) > 2 ? point! : said
}
/** The most words of a line of what they will learn, before what follows its point is left out. */
const LEARN_WORDS = 12
export function withLearned(plan: Pick<Plan, 'learn'>, lesson: LessonDoc): LessonDoc {
  if (!plan.learn?.length || (lesson.pages.length === 1 && lesson.pages[0]!.kind === 'workspace')) return lesson
  const page = { id: 'what-you-learn', kind: 'text', input: { title: LEARN_TITLE, body: plan.learn.map(line => `- ${dollarsSaid(learnLine(line))}`).join('\n') } }
  const own = lesson.pages.findIndex(one => one.kind === 'text' && SAYS_LEARN.test(String((one.input as { title?: unknown })?.title ?? '')))
  const pages = lesson.pages.filter((_, n) => n !== own)
  // After the page that says what the subject is: the first, or the second when the course opens on a try.
  const at = pages.slice(0, 2).findIndex(one => ['introduction', 'text', 'read-code'].includes(one.kind)) + 1
  const ids = new Set(pages.map(one => one.id))
  if (ids.has(page.id)) page.id = `what-you-learn-${ids.size}`
  return { ...lesson, pages: [...pages.slice(0, at), page, ...pages.slice(at)] }
}

/** The first planned lesson the course does not have. */
export const nextLesson = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  plan.lessons.find(lesson => !course?.lessons.some(made => made.id === lesson.id))

// What a weak AI gets wrong in the shape of a page although what it means is plain, put right instead of refused.
/** Only numbers, so the answer is one: "20 \\times 3", "\\frac{3}{4}". */
const IS_SUM = /^(?:\\(?:times|div|cdot|d?frac|left|right)|[\d\s.,+*/(){}-])+$/
/** A sine, a cosine, a tangent or π never comes out whole, so its answer is rounded whatever form was asked for. */
const NEEDS_ROUNDING = /(?:sin|cos|tan)(?![a-z])|\\pi(?![a-z])|π|\bpi\b/
export const ANGLES = /\b(?:trig\w*|sines?|cosines?|tangents?|soh|pythag\w*|hypotenuse|right(?:-angled)? triangles?|circles?|circumference|cylinders?|cones?|spheres?|elevation)\b/i
const SAME_FORM: Record<string, string> = { expression: 'any', simplified: 'any', factorised: 'factored', factorized: 'factored', integer: 'number' }
/** Where the people in a puzzle are made up, so its clues say who came first. */
const PUZZLES = /\b(?:logic|puzzles?|riddles?|clues?|deduction)\b/i
const WHY_RIGHT = new Set(['keypad', 'build-from-tiles'])
const KNOWS_WHY = new Set(['choose-one', 'choose-many', 'choose-points', 'match-pairs', 'put-in-order', 'fill-gaps', 'change-and-see'])
type Loose = Record<string, any>
const NOTE = /^`?(?:#\s|\/\/)/
/** Gives every line of a list its id, and takes a bare text for a line that is only its words. */
function named(list: unknown[], words: 'label' | 'left'): unknown[] {
  const used = new Set(list.map(one => (one as Loose)?.id).filter(id => typeof id === 'string'))
  return list.map((sent, n) => {
    const raw: any = typeof sent === 'string' ? { [words]: sent } : sent
    // A small AI writes "text" where the page wants "label".
    const one: any = raw && typeof raw === 'object' && raw[words] === undefined && typeof raw.text === 'string' ? { ...raw, [words]: raw.text, text: undefined } : raw
    if (one && typeof one === 'object' && one.text === undefined) delete one.text
    if (!one || typeof one !== 'object' || typeof one.id === 'string') return one
    let id = slug(String(one[words] ?? '')).slice(0, 24).replace(/-+$/, '') || `${n + 1}`
    while (used.has(id)) id += `-${n + 1}`
    used.add(id)
    return { id, ...one }
  })
}
/** An AI writes the short form: no ids, "right: true" on the choices that are, and lines to put in order as plain text. */
function filledIn(kind: unknown, input: Loose): Loose {
  const simulated = simulationsOfKind(kind)
  if (simulated) return simulated.tidied(input)
  if (kind === 'solution') return solutionTidied(input)
  if (kind === 'match-pairs' && Array.isArray(input.pairs)) return { ...input, pairs: named(input.pairs, 'left') }
  if (kind === 'put-in-order' && Array.isArray(input.items)) {
    // A line that is only a note could stand anywhere, so it is no line to put in order.
    const lines = input.items.filter(item => !NOTE.test(String(item?.label ?? item)))
    return { ...input, items: named(lines.length < 3 ? input.items : lines, 'label') }
  }
  const key = kind === 'choose-one' ? 'answer' : kind === 'choose-many' ? 'answers' : undefined
  if (!key || !Array.isArray(input.choices)) return input
  if (kind === 'choose-one' && input.language !== undefined) { const { language: _, ...rest } = input; input = rest }
  const choices = named(input.choices, 'label') as Loose[]
  // An answer may also be told by the words of its choice.
  const idOf = (answer: unknown) => (choices.some(one => one?.id === answer) ? answer : choices.find(one => one?.label === answer)?.id ?? answer)
  const right = choices.filter(one => one?.right === true || one?.correct === true).map(one => one.id)
  const said = key === 'answer' && Array.isArray(input.answers) ? (input.answers[0]?.text ?? input.answers[0]?.label ?? input.answers[0]) : input[key]
  const answer = said ?? (key === 'answers' ? (right.length ? right : undefined) : right.length === 1 ? right[0] : undefined)
  if (answer === undefined) return { ...input, choices }
  const { answers: _answers, language: _language, mistakes, ...kept } = input
  return {
    ...(key === 'answer' ? kept : input), [key]: Array.isArray(answer) ? answer.map(idOf) : idOf(answer),
    choices: choices.map((one, n) => {
      if (!one || typeof one !== 'object') return one
      const { right: _, correct: __, ...rest } = one
      const hint = rest.hint ?? (Array.isArray(mistakes) ? mistakes.find((m: Loose) => m?.put === n || m?.put === rest.label)?.say : undefined)
      return hint ? { ...rest, hint } : rest
    }),
  }
}

/** A circuit cannot be drawn with a lamp that lights when a switch is open. Such a lamp only says what the switch shows
 *  already, so the goal asks for the switch itself. */
function withoutNots(input: Loose): Loose {
  const { results, controls, goal } = input
  if (!Array.isArray(results) || !Array.isArray(controls) || typeof goal !== 'string') return input
  const off = (result: Loose) => { const name = /^\s*not\s+(\w+)\s*$/.exec(String(result?.formula))?.[1]; return controls.some(control => control?.name === name) ? name : undefined }
  const lamps = results.filter(result => !off(result))
  if (!lamps.length || lamps.length === results.length) return input
  return { ...input, results: lamps, goal: results.reduce((asked, result) => (off(result) && /^\w+$/.test(String(result.name)) ? asked.replace(new RegExp(`\\b${result.name}\\b`, 'g'), `(not ${off(result)})`) : asked), goal) }
}

/** What a page has beside the fields of its lesson type. */
const PAGE_FIELDS = new Set(['id', 'at', 'new', 'kind', 'task', 'before', 'mark', 'drop', 'input', 'help', ...GOES_ON_FIELDS])
/** The part that works a line of tiles out reads × and −, and not ÷. */
const divides = (value: unknown): unknown => (typeof value === 'string' ? value.replace(/\s*÷\s*/g, ' \\div ').trim() : Array.isArray(value) ? value.map(divides) : value)
const linesRead = (input: Loose): Loose => (!('line' in input || 'tiles' in input) ? input : {
  ...input, ...('line' in input ? { line: divides(input.line) } : {}), ...('tiles' in input ? { tiles: divides(input.tiles) } : {}),
  ...(Array.isArray(input.mistakes) ? { mistakes: input.mistakes.map((one: Loose) => (one?.tiles ? { ...one, tiles: divides(one.tiles) } : one)) } : {}),
})

/** What stands in front of a keypad's answer, "$" or "c =", and not words above its question. A $ alone opens no maths. */
function besideSlot(before: unknown): string | undefined {
  const [only, ...more] = Array.isArray(before) ? before : [before]
  const said = more.length ? undefined : typeof only === 'string' ? only : only?.text
  if (typeof said !== 'string' || said.length > 60 || /\p{L}{2,}\s+\p{L}{2,}/u.test(said)) return undefined
  const bare = said.trim().replace(/^\$(.+)\$$/, '$1').trim()
  return /^\\?[$＄]$/.test(bare) ? '\\$' : /^[£€¥]$|[=≈<>≤≥]$/.test(bare) ? bare : undefined
}

/** An AI may write a page flat, with its fields beside "kind" and "before" as plain text: { kind, before: 'A till.',
 *  prompt }. It is less to write on every page, and nothing can land on the wrong side of "input". */
export function laidOut(sent: unknown): unknown {
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) return sent
  const inner = (sent as Loose).input
  // Help stands beside "input", and is easily put in it.
  if (inner && typeof inner === 'object' && 'help' in inner) { const { help, ...input } = inner; return laidOut({ help, ...sent, input }) }
  const { input, before, ...page } = Object.fromEntries(Object.entries(sent).filter(([name]) => PAGE_FIELDS.has(name))) as Loose
  const flat = Object.entries(sent).filter(([name]) => !PAGE_FIELDS.has(name))
  const shown = (part: Loose | string) => (typeof part === 'string' ? { text: part } : part && typeof part.type === 'string' ? { figure: part } : part)
  if (page.kind === 'keypad' && (input === undefined || (input && typeof input === 'object'))) {
    const [above, inside] = [besideSlot(before), besideSlot(input?.before)]
    if (above || (inside && inside !== input.before)) return laidOut({ ...page, ...(above || before === undefined ? {} : { before }), input: { ...Object.fromEntries(flat), ...input, before: inside ?? input?.before ?? above } })
  }
  return {
    ...page, ...(before === undefined ? {} : { before: before === null ? null : (Array.isArray(before) ? before : [before]).map(shown) }),
    ...(!flat.length ? (input === undefined ? {} : { input: input && typeof input === 'object' ? linesRead(graphsWritten(input)) : input }) : { input: linesRead(graphsWritten({ ...Object.fromEntries(flat), ...(input && typeof input === 'object' ? input : {}) })) }),
  }
}

/** An AI edits a page in the form it wrote it in: flat, and with plain text above the question. */
export function laidOutOps(sent: unknown, byAnAi = false): unknown {
  if (!Array.isArray(sent)) return sent
  const ops = byAnAi ? sent.map(call => (call?.op === 'page.add' || call?.op === 'page.set' ? moneySaid(call) : call)) : sent
  return ops.map(call => {
    if (call?.op === 'page.add') return { ...call, args: { ...call.args, page: laidOut(call.args?.page) } }
    if (call?.op !== 'page.set' || !call.args) return call
    const { lessonId, pageId, ...page } = call.args
    const { input, ...rest } = laidOut(page) as Loose
    // Only a page with an answer to type or a line to build calls its reason "whyRight", and it was written as "why".
    const { why, ...said } = input && typeof input === 'object' ? input : {} as Loose
    const typed = why !== undefined && ('sameAs' in said || 'line' in said)
    return { ...call, args: { lessonId, pageId, ...rest, ...(input === undefined ? {} : { input: typed ? { ...said, whyRight: why } : input }) } }
  })
}

const CODE_LINE = /^\s{2,}\S|[;{}]\s*(?:\/\/.*)?$|^\s*(?:for|while|if|elif|else|def)\b.*:\s*(?:#.*)?$|\b(?:print(?:ln)?|console\.log)\s*\(.*\)\s*(?:#.*)?$|^\s*\w+\s*[-+*/]?=\s*\S+(?:\s*[-+*/%]\s*\S+)*$/
const isCode = (text: string) => text.split('\n').filter(line => line.trim()).every(line => CODE_LINE.test(line))
/** A typed \n in words is a new line, but inside code marks, maths or quotes, where it is the two characters. */
export const linesInWords = (said: string) => said.includes('\\n')
  ? said.split(/(`+[^`]*`+|\$[^$\n]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|"[^"\n]*")/).map((part, n) => (n % 2 ? part : part.replace(/\\n/g, '\n'))).join('')
  : said
/** Every field of words on a page, wherever it stands: in a choice, a reply to a mistake, a hole, a hint of a test. */
const WORDS = new Set(['title', 'prompt', 'body', 'teach', 'why', 'whyRight', 'hint', 'hints', 'say', 'label', 'step', 'after', 'point', 'left', 'right', 'case', 'what', 'course'])
const KEPT_MARKS = /(`+[^`]*`+|\$[^$\n]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|"[^"\n]*")/
/** "a **variable**—a named box" is "a **variable**, a named box": no long dash is shown. Maths, code and quotes keep theirs. */
export const withoutDashes = (said: string) => /[\u2014\u2015]| \u2013 /.test(said)
  ? said.split(KEPT_MARKS).map((part, n) => (n % 2 ? part : part.replace(/\s*[\u2014\u2015]\s*| \u2013 /g, ', ').replace(/,\s*([,.;:!?])/g, '$1').replace(n ? /$^/ : /^, /, ''))).join('')
  : said
/** The words of a page with their typed \n made new lines and no long dash. Code, answers and what a program prints stay as they are. */
function proseLines(sent: unknown): unknown {
  if (!sent || typeof sent !== 'object') return sent
  // Beside code a choice may be what the program prints, dash and all.
  const printed = hasCode(JSON.stringify(sent)) ? new Set(['label', 'left', 'right']) : new Set()
  const walk = (value: unknown, name: string): unknown => {
    if (typeof value === 'string') return !WORDS.has(name) ? value : printed.has(name) ? linesInWords(value) : withoutDashes(linesInWords(value))
    if (Array.isArray(value)) return value.map(one => walk(one, name))
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, walk(one, key)]))
  }
  const page = sent as Loose
  return {
    ...page,
    ...(page.input && typeof page.input === 'object' ? { input: walk(page.input, '') } : {}),
    ...(Array.isArray(page.before) ? { before: page.before.map((part: Loose) => (typeof part?.text === 'string' ? { ...part, text: withoutDashes(part.text) } : part)) } : {}),
  }
}
/** A program that stands in an explanation without its marks is put in them. One line of it may be a sentence, so two or more. */
const programMarked = (said: string, language: string) => said.includes('```') ? said : said.split(/\n{2,}/)
  .map(part => (part.trim().includes('\n') && !/^\s*(?:[-*#>]|\d+[.)])\s/.test(part) && isCode(part) ? `\`\`\`${language}\n${part.replace(/^\n+|\s+$/g, '')}\n\`\`\`` : part)).join('\n\n')
/** Code sent as plain words, above a question or in it, is shown as code: as words its lines read as sentences, and the page as too long. */
function codeShown(sent: unknown, topic: string): unknown {
  const language = [...workIn(topic), ...writeIn(topic)][0]
  if (!language || !sent || typeof sent !== 'object') return sent
  const page = { ...sent as Loose }
  const figure = (code: string) => ({ figure: { type: 'code', language, code } })
  if (Array.isArray(page.before)) page.before = page.before.map(part => {
    if (typeof part?.text !== 'string') return part
    const code = part.text.replace(/^\s*```\w*\n|\n?```\s*$/g, '').replace(/^\n+|\s+$/g, '')
    return code && isCode(code) ? figure(code) : part
  })
  for (const field of ['body', 'teach']) if (typeof page.input?.[field] === 'string') page.input = { ...page.input, [field]: programMarked(page.input[field], language) }
  const prompt = page.input?.prompt
  if (typeof prompt !== 'string' || !prompt.includes('\n') || prompt.includes('```')) return page
  const lines = prompt.split('\n').filter(line => line.trim())
  const words = lines.filter(line => !isCode(line)), code = lines.filter(isCode)
  return words.length && code.length ? { ...page, before: [...(page.before ?? []), figure(code.join('\n'))], input: { ...page.input, prompt: words.join('\n') } } : page
}

/** Small slips that change nothing a learner sees: an empty test, a pad that does not fit, a note on code that is not there. */
function withoutSlips(kind: string, sent: Loose, before: unknown): Loose {
  if (!sent || typeof sent !== 'object') return sent
  const input: Loose = { ...sent }
  if (kind === 'keypad' && input.pad === 'calculator' && input.form !== 'rounded') delete input.pad
  if (kind === 'choose-one' && Array.isArray(input.choices) && !(Array.isArray(before) && before.some(part => part?.plot || part?.figure))) input.choices = input.choices.map((choice: Loose) => { if (!choice?.shows) return choice; const { shows: _, ...rest } = choice; return rest })
  if ((kind === 'write-code' || kind === 'workspace') && Array.isArray(input.tests)) input.tests = input.tests.map((test: Loose) => {
    if (!test || typeof test !== 'object') return test
    const { run, has, ...rest } = test
    return { ...rest, ...(typeof run === 'string' && run.trim() ? { run } : {}), ...(has && typeof has === 'object' ? { has } : {}) }
  })
  if (kind === 'write-code' && Array.isArray(input.notes)) {
    const code = [input.above, input.code, input.below].filter(part => typeof part === 'string').join('\n')
    input.notes = input.notes.filter((note: Loose) => typeof note?.on !== 'string' || findAll(code, note.on).length)
    if (!input.notes.length) delete input.notes
  }
  return input
}

/** Also names every page, so that one can be mended alone. */
/** A graph with two curves of one name: nothing can tell them apart, so the second takes a letter that is free. */
function namedApart(graph: Loose): Loose {
  if (!Array.isArray(graph?.curves)) return graph
  // A curve sent without a name is called "f", so two of them clash as much as two named alike.
  const nameOf = (curve: Loose) => curve?.name ?? 'f'
  const names = new Set(graph.curves.map(nameOf))
  const taken = new Set<unknown>()
  const curves = graph.curves.map((curve: Loose) => {
    if (!curve || typeof nameOf(curve) !== 'string' || !taken.has(nameOf(curve))) return (taken.add(nameOf(curve)), curve)
    const name = [...'fghpqrstuvw'].find(letter => !names.has(letter) && !taken.has(letter)) ?? curve.name
    taken.add(name)
    return { ...curve, name }
  })
  return { ...graph, curves }
}

export function tidyPages(sent: unknown, topic = ''): unknown {
  if (!Array.isArray(sent)) return sent
  const pages: any[] = sent.map(moneySaid).map(page => {
    if (!page?.input || typeof page.input !== 'object' || !('before' in page.input) || (page.kind === 'keypad' && besideSlot(page.input.before))) return laidOut(page)
    const { before, ...input } = page.input
    return laidOut({ ...page, before: page.before ?? before, input })
  }).map(linesPutRight).map(proseLines).map(page => codeShown(page, topic))
  let slid = false
  /** Sliding until the number shows is watching. Once is right; after that the results wait for Check, so it is worked out. */
  const covered = (input: unknown) => {
    if (!slidesTo(input)) return false
    const again = slid
    slid = true
    return again && (input as Loose).cover === undefined
  }
  const used = new Set(pages.map(page => page?.id).filter(id => typeof id === 'string'))
  return pages.map((page, n) => {
    if (!page || typeof page !== 'object') return page
    const tidy: Record<string, any> = { ...page }
    if (tidy.input && typeof tidy.input === 'object') tidy.input = codeMended(filledIn(tidy.kind, tidy.input))
    if (Array.isArray(tidy.before)) tidy.before = tidy.before.map((part: Loose) => (part?.plot ? { ...part, plot: namedApart(part.plot) } : part))
    if (tidy.kind === 'plot') tidy.input = namedApart(tidy.input)
    if (tidy.kind === 'change-and-see' && covered(tidy.input)) tidy.input = { ...tidy.input, cover: true }
    if (tidy.kind === 'change-and-see' && tidy.input?.circuit === true) tidy.input = withoutNots(tidy.input)
    if (tidy.kind === 'change-and-see') tidy.input = goalSaid(resultGoal(widened(tidy.input, JSON.stringify(tidy.before ?? ''))))
    if (tidy.kind === 'keypad' && tidy.input) {
      const { form, sameAs } = tidy.input
      if ((form === undefined || form === 'number' || form === 'decimal' || form === 'any') && (NEEDS_ROUNDING.test(String(sameAs)) || Number.isInteger(tidy.input.to))) tidy.input = { ...tidy.input, form: 'rounded' }
      else if (form in SAME_FORM) tidy.input = { ...tidy.input, form: SAME_FORM[form] }
      else if (form === undefined && IS_SUM.test(String(sameAs ?? 'x'))) tidy.input = { ...tidy.input, form: 'number' }
    }
    // An empty reply is one that was not written. The checks then say which mistakes have none.
    const { choices, pairs, mistakes, hint } = tidy.input ?? {}
    if (hint === '') { const { hint: _, ...input } = tidy.input; tidy.input = input }
    const spoken = (list: Loose[]) => list.map(one => { if (one?.hint !== '') return one; const { hint: _, ...rest } = one; return rest })
    if (Array.isArray(choices)) tidy.input = { ...tidy.input, choices: spoken(choices) }
    if (Array.isArray(pairs)) tidy.input = { ...tidy.input, pairs: spoken(pairs) }
    if (Array.isArray(mistakes) && (tidy.kind === 'keypad' || tidy.kind === 'fill-gaps')) {
      // A wrong tile is "put" and a wrong number is "entry", and the two are easily swapped.
      const [name, other] = tidy.kind === 'keypad' ? ['entry', 'put'] : ['put', 'entry']
      const named = mistakes.filter(mistake => mistake && typeof mistake === 'object').map(({ [other]: swapped, ...mistake }) => (swapped === undefined || mistake[name] !== undefined ? mistake : { ...mistake, [name]: swapped }))
      // Nobody types a sum on a pad for numbers, so a reply to one would never be seen.
      const typed = tidy.kind === 'keypad' && tidy.input.form === 'number' ? named.filter(mistake => !/[+*×÷]/.test(String(mistake.entry))) : named
      tidy.input = { ...tidy.input, mistakes: typed.filter(mistake => mistake.say !== '' && mistake[name] !== '') }
    }
    // The reason has another name on a page that asks for a number, and the two are easily swapped. With both there, the one
    // to swap was sent last: the other was kept from before a refusal.
    if (WHY_RIGHT.has(tidy.kind) && tidy.input?.why !== undefined) { const { why, ...input } = tidy.input; tidy.input = { ...input, whyRight: why } }
    if (KNOWS_WHY.has(tidy.kind) && tidy.input?.whyRight !== undefined) { const { whyRight, ...input } = tidy.input; tidy.input = { ...input, why: whyRight } }
    // Syntax can work clues out, so nobody is asked to send them again.
    if (tidy.kind === 'solve-clues' && Array.isArray(tidy.input?.things) && Array.isArray(tidy.input.places)) {
      const mended = mendedPuzzle(tidy.input, PUZZLES.test(topic))
      const { prompt } = tidy.input
      if (mended) tidy.input = { ...tidy.input, ...mended, ...(typeof prompt === 'string' ? { prompt: withoutClues(prompt, tidy.input, true) || (inEnglish(prompt) ? 'Put each one in its place.' : prompt) } : {}) }
      const above = Array.isArray(tidy.before) ? tidy.before.map(part => (typeof part?.text === 'string' ? { text: withoutClues(part.text, tidy.input, !!mended) } : part)).filter(part => part?.text !== '') : []
      if (above.length) tidy.before = above
      else delete tidy.before
    }
    // A tile that is also an answer is there already, and one that has a reply and no place was forgotten.
    if (tidy.kind === 'fill-gaps' && Array.isArray(tidy.input?.answers) && !tidy.input.instead) {
      const extra = (Array.isArray(tidy.input.extra) ? tidy.input.extra : []).filter((tile: unknown) => !tidy.input.answers.includes(tile))
      const replied = (Array.isArray(tidy.input.mistakes) ? tidy.input.mistakes : []).map((mistake: Loose) => mistake?.put).filter((tile: unknown) => typeof tile === 'string' && !tidy.input.answers.includes(tile))
      const forgotten = [...new Set(replied.filter((tile: string) => !extra.includes(tile)))]
      const tiles = extra.length ? [...extra, ...forgotten].slice(0, 5) : forgotten
      const kept = Array.isArray(tidy.input.mistakes) ? tidy.input.mistakes.filter((mistake: Loose) => typeof mistake?.put !== 'string' || tidy.input.answers.includes(mistake.put) || tiles.includes(mistake.put)) : tidy.input.mistakes
      tidy.input = { ...tidy.input, extra: tiles, ...(Array.isArray(kept) && kept.length ? { mistakes: kept } : {}) }
    }
    // A reply to a mistake that goes on to the next step loses that step: it is still theirs to find. A line they mend keeps it.
    for (const [list, field] of [['mistakes', 'say'], ['choices', 'hint']] as const) {
      if (Array.isArray(tidy.input?.[list]) && !mendsLine(tidy, list)) tidy.input = { ...tidy.input, [list]: tidy.input[list].map((one: Loose) => (typeof one?.[field] === 'string' ? { ...one, [field]: withoutNextStep(one[field]) } : one)) }
    }
    tidy.input = withoutSlips(tidy.kind, tidy.input, tidy.before)
    if (typeof tidy.id !== 'string') {
      let id = `${slug(String(tidy.kind ?? 'page'))}-${n + 1}`
      while (used.has(id)) id += 'a'
      used.add(id)
      tidy.id = id
    }
    return questionJoined(tidy)
  })
}

/** Says what Syntax changed in the clues: another page may speak of them. */
export function cluesMended(sent: readonly unknown[], pages: readonly PageDoc[]): string | undefined {
  const puzzle = (page: unknown) => { const { kind, input } = (page ?? {}) as { kind?: string; input?: { things?: string[]; clues?: string[] } }; return kind === 'solve-clues' && input ? { order: input.things ?? [], clues: input.clues ?? [] } : null }
  const quoted = (clues: string[]) => clues.map(clue => `"${clue}"`).join(', ')
  const changed = pages.flatMap((page, n) => {
    const [now, was] = [puzzle(page), puzzle(sent[n])]
    if (!now || !was) return []
    const [more, gone] = [now.clues.filter(clue => !was.clues.includes(clue)), was.clues.filter(clue => !now.clues.includes(clue))]
    const said = [...(now.order.join() === was.order.join() ? [] : [`the order is ${now.order.join(', ')}`]), ...(more.length ? [`added ${quoted(more)}`] : []), ...(gone.length ? [`left out ${quoted(gone)}`] : [])]
    return said.length ? [`${page.id}: ${said.join('; ')}`] : []
  })
  return changed.length ? `Syntax made one answer right in each puzzle. ${changed.join('. ')}. Only if another page says otherwise, mend it with write_lesson.` : undefined
}

/** A field the lesson type does not have is left out, not refused: it changes nothing, and asking for it back costs a
 *  whole answer. Where something is missing too it may be that thing under another name, so then it is said. */
export function withoutExtras(pages: unknown, lessonTypes: LessonTypes): unknown {
  if (!Array.isArray(pages)) return pages
  return pages.map(page => {
    const read = lessonTypes.get(page?.kind)?.input.safeParse(page.input)
    if (!read || read.success) return page
    const extras = read.error.issues.flatMap(issue => (issue.code === 'unrecognized_keys' && !issue.path.length ? issue.keys : []))
    const lacks = read.error.issues.some(({ path }) => path.length === 1 && path[0] !== 'worked' && page.input[path[0]!] === undefined)
    return !extras.length || lacks ? page : { ...page, input: Object.fromEntries(Object.entries(page.input).filter(([name]) => !extras.includes(name))) }
  })
}

type Draft = NonNullable<Plan['drafts']>[string]
/** The whole lesson, when only what changed since its refusal was sent: each page says "at", its number in the refusal,
 *  and brings the fields that differ. `fix` when it is not plain which pages are meant. */
export function mendPages(draft: Draft | undefined, sent: readonly unknown[]): { pages: unknown[]; mended: boolean } | { fix: string } {
  // A page with "new": true goes in before the page its "at" names, or last when "at" is past the end.
  const added = (page: unknown) => (page as Loose | null)?.new === true && (page as Loose).at !== undefined
  const fresh = draft ? sent.map(laidOut).filter(added) as Loose[] : []
  if (fresh.length) sent = sent.filter(page => !added(page))
  const changes = sent.map(laidOut).map(page => {
    if (!page || typeof page !== 'object') return { page }
    // "new": false or null says the page is not new, which is what a page with "at" and no "new" is.
    const { at, new: _, ...rest } = page as Record<string, any>
    const n = at === undefined ? draft?.pages.findIndex(one => one.id === rest.id) ?? -1 : Number(at)
    return { page: rest as Record<string, any>, n, said: at !== undefined }
  })
  const whole = { pages: changes.map(({ page }) => page), mended: false }
  // As many pages as before can still be changes: pages to drop, or a page that is named and sent without all it had.
  const less = ({ n = -1, page, said }: (typeof changes)[number]) => said && Object.keys(draft?.pages[n]?.input ?? {}).some(name => !(name in ((page as Loose).input ?? {})))
  const inPart = changes.every(({ n = -1 }) => n >= 0) && changes.some(change => !!change.page && ((change.page as Loose).drop || !(change.page as Loose).kind || less(change)))
  if (!draft || (sent.length >= draft.pages.length && !inPart && !fresh.length)) return whole
  // A lesson type that is a whole lesson, sent by itself, is the lesson: no kept page can stand beside it.
  const alone = changes.length === 1 && ALONE.includes((changes[0]!.page as Loose | null)?.kind)
  if (alone) {
    const same = draft.pages.findIndex(({ kind }) => kind === (changes[0]!.page as Loose).kind)
    if (same < 0) return whole
    changes[0]!.n = same
  }
  // A weak AI told of pages 1 and 4 may send 2 and 5. Taken at its word, it would spoil two good pages and mend none.
  const refused = draft.refused ?? []
  const names = (by: number) => refused.length > 0 && refused.every(at => changes.some(({ n, said }) => said && n === at + by))
  if (!names(0) && names(1) && changes.every(({ n = 0, page, said }) => said && n > 0 && [undefined, draft.pages[n - 1]?.kind].includes((page as Loose | null)?.kind))) for (const change of changes) change.n! -= 1
  // Just the refused pages again, in their order and of their lesson types, with no number or with it in the wrong place.
  const again = [...refused].sort((a, b) => a - b)
  if (again.length === changes.length && changes.every(({ n, page, said }, i) => !said && n === -1 && (page as Loose | null)?.kind === draft.pages[again[i]!]?.kind)) changes.forEach((change, i) => { change.n = again[i]! })
  if (!changes.every(({ n = -1 }) => n >= 0 && n in draft.pages)) {
    if (!changes.some(({ said }) => said) && sent.length * 2 > draft.pages.length) return whole
    return { fix: `Say which page each of these is, with "at", a number from 0 to ${draft.pages.length - 1}. Or send the whole lesson without it.` }
  }
  const byNumber = new Map(changes.map(({ n, page }) => [n, page as Record<string, any>]))
  const addedAt = (n: number) => fresh.filter(({ at }) => Math.min(Number(at), draft.pages.length) === n).map(({ at: _, new: __, ...page }) => page)
  const pages = [...draft.pages.flatMap((page, n) => [...addedAt(n), ...changedPage(page, n)]), ...addedAt(draft.pages.length)]
  return { pages, mended: true }
  function changedPage(page: Record<string, unknown>, n: number) {
    const change = byNumber.get(n)
    if (!change) return alone ? [] : [page]
    if (change.drop) return []
    // New choices that say themselves which is right leave nothing of the old answer.
    const { answer: _, answers: __, ...rest } = page.input as Loose
    const kept = Array.isArray(change.input?.choices) && change.input.choices.some((one: Loose) => one?.right) ? rest : page.input as object
    const { before, ...same } = { ...page, ...change } as Loose
    // Told to send only what changes, an AI that asks in another way sends the new question and not the scene again.
    if (change.kind && change.kind !== page.kind) return [{ ...change, ...(change.before === undefined && page.before ? { before: page.before } : {}) }]
    return [{ ...same, ...(before ? { before } : {}), input: Object.fromEntries(Object.entries({ ...kept, ...change.input }).filter(([, value]) => value !== null)) }]
  }
}

/** The pages that problems name, by number. */
export const pagesNamed = (problems: readonly { at: string }[]) => [...new Set(problems.flatMap(({ at }) => /^pages\[(\d+)\]/.exec(at)?.[1] ?? []))].map(Number).sort((a, b) => a - b)

/** What to send after a refusal. A weak AI counts pages from 1, so the number is given as it must be sent. It ends with
 *  the one thing to do now, when the lesson is known. */
export const NOT_IN_CHAT = 'A lesson written in the chat can\'t be played. The draft is kept here, so if the chat ends early, the person can say "continue" to go on.'
export function howToMend(problems: readonly { at: string }[], lesson?: { id: string; pages: number }): string {
  const numbers = pagesNamed(problems)
  const whole = problems.some(({ at }) => at === 'pages')
  const which = numbers.length ? `, each with its number: ${numbers.map(n => `"at": ${n}`).join(', ')}` : ', each with "at": its number, counted from 0'
  const now = !lesson ? [] : [`Now call write_lesson for lessonId "${lesson.id}" with ${numbers.length && !whole
    ? `${numbers.length === 1 ? 'page' : 'pages'} ${numbers.map(n => `"at": ${n}`).join(', ')} only. ${lesson.pages - numbers.length === 1 ? 'The other one is kept.' : `The other ${lesson.pages - numbers.length} are kept.`}`
    : 'the pages that change.'} ${NOT_IN_CHAT}`]
  return [`Send only the pages that change${which} (the first page is 0), and in each only the fields that change. null takes a field out, "drop": true a page. A new page goes in with "at": the page it goes before, and "new": true.`, ...now].join('\n')
}

export const lessonFixes = {
  'lesson-short': `Show a worked example and let them try it. A write-code exercise with an explanation in "teach" can stand alone. Otherwise the first lesson needs at least ${OPENING_PAGES.least} pages, later lessons at least ${LESSON_PAGES.least}.`,
  'telling-long': 'Keep what the next question needs. Show one small example as lines of maths or code, which are not counted. Give the rest a page of its own.',
  'says-nothing': 'Start from one small case with real numbers or a real line of code. Say what it shows, then give the thing its name.',
  'to-the-writer': 'Write only what the learner reads, and speak to them as "you". Nothing about the lesson, its questions or how to explain.',
  'maths-in-words': 'Say what is done in one sentence. Then put every step on a line of its own, with the part that changes in \\mark{}, like this:\n\nYou know what $p$ equals, so put that in its place.\n\n$p = c + 2$\n$\\mark{p} + 3c = 10$\n$\\mark{(c + 2)} + 3c = 10$\n$4c = 8$\n$c = 2$\n\nA line may end with a short note in round brackets.',
  'code-answer-shown': 'Use a different worked example. Leave the change requested in the prompt for the learner to make.',
  'workspace-not-alone': 'Send the workspace as the only page of its lesson, with the explaining in its "teach". What the other pages do goes in a lesson before it.',
  'not-explained': 'Show one worked step and explain why it works. Put it before a question that needs an unfamiliar method, or after a prediction the learner can already make.',
  'word-unexplained': 'Say it in words they know, as "gets $x$ by itself", or show what it means on an earlier page, with the word in bold.',
  'many-new-words': 'Keep the word this page is about. Take the others out of it, and give each to the page where it is first used, with its meaning in a short sentence before the question.',
  'says-several': 'This page says several things. Give each its own page, in order, with --- on a line of its own between them, and give each idea room to be explained. A page that says one thing stays one page.',
  'tells-more': 'Add a page to do after one of them, "new": true: a question on what the page before it just showed. Keep every explanation. A lesson needs at least as many pages to do as pages to read, and never more than three told pages in a row.',
  'lesson-long': 'Say each page in fewer words, and join pages that make the same move. Keep every step of the plan: nothing it asked for is left out.',
  'function-unseen': 'Ask for a whole program instead, without `def` or `return`. Put what is given in "above", such as price = 4, and test what is typed and printed: {"types": ["4", "7"], "prints": "Too low\nCorrect"}. Or show a function working on a page before this one, and say what it does.',
  'only-picks': craftFixes['only-picks'],
  'mostly-picks': 'Send this page whole as another lesson type, on which the learner makes the answer: {makes}.',
  'maths-aside': 'Choose another lesson type for this task: {asks}.',
  'asks-meanings': 'Put a case on the left and what comes of it on the right: "The wire is cut" and "The bulb goes out". The text page has said what the words mean.',
  'nothing-to-find': 'Add a second control, or make this one a number with a range, so there is something to work out.',
  'goal-unsaid': 'Ask for what the goal tests, with its number: "Make the bill exactly £60."',
  'not-drawn': 'Every control is a switch, every result is a lamp, and each switch stands in one place: "key and wire" in a row, "key or wire" side by side. So no "not" in a formula, and no switch in two lamps unless the lamps share that part of the loop. What must stay off goes in the goal: "bulb and not key". For amounts, take "circuit" out.',
  'copies-number': 'Keep one such page. Make this one a number to work out: ask for the total, for what is left, or for what it is after something changes.',
  'not-asked-for': 'Put the exact words or value in the prompt, in backticks. Or take them out of the test.',
  'one-case': 'Put the values in "above", one line each, such as let age = 8, or age = 8 in Python. Give one test for each case: {"prints": "Child"} and {"when": {"age": 30}, "prints": "Adult"}. A Python program that asks gets a test for each thing typed: {"types": ["Paris"], "prints": "Yes!"}.',
  'yes-or-no': 'Give the formula of something real that changes: a price, a current, a time. A lamp that is on or off is a test by itself: key and wire.',
  'told-not-held': 'Take that control out and write its number in the formula. Or leave its number out of the question, so the learner finds it.',
  'idle-line': 'Take that line out: every line has to matter, and only one order may be right.',
  'question-long': `About ${QUESTION.aim} words: "What does it print?", "Drag the corner to 5 m." The program or the picture carries the rest, the same as on the page before, and the reason goes in the reply.`,
  'question-not-last': 'Put that fact in a short sentence before the question, and end on what is asked.',
  'which-first': 'Show in "before" exactly what the screen shows, line by line. Or take out the line nobody asked for.',
  'orders-steps': 'Have them do it instead: give a case and ask for the answer of one step (keypad), or for the whole thing. put-in-order is for what makes the next thing happen.',
  'pairs-overlap': 'Make each right side true of its own left side only, or change one of the cases.',
  'silent-pairs': 'Give each of these pairs a "hint", as in {"left": "Up 2, along 4", "right": "1/2", "hint": "It climbs less than it goes along."}. It says what to see in the left side, whichever wrong partner that got, and never names the right one.',
  'few-clues': 'Use 4 things or more, and clues that settle nothing alone: "is not next to", "is 2nd or 3rd".',
  'asking-long': 'Cut the scene to what the question needs, the question to ten words and each choice to a few.',
  'only-asks': 'Say first what they did, then ask or point: "You counted the 5 too. Is 5 less than 5?"',
  'same-reason': 'Say why this answer is right, with what stands on this page.',
  'clues-in-english': 'Syntax reads and writes clues in English only. Send this page whole as another lesson type: {asks}.',
  'nothing-to-see': 'Say in words what it would show. The only figures a page can hold are code and bars.',
  'lines-not-drawn': 'Draw the lines the page names: put their formulas in "curves", one curve for each line.',
  'no-graph': 'Put the lines above the question where they have worked out the place, and ask what it means there: "before": [{"plot": {"x": {"min": 0, "max": 10, "label": "x"}, "y": {"min": 0, "max": 10, "label": "y"}, "curves": [{"name": "a", "formula": "x + 1", "label": "First", "color": "blue"}, {"name": "b", "formula": "2x - 1", "label": "Second", "color": "orange"}]}}]. Use the lesson\'s own lines.',
  'indent-unsaid': 'Say it on this page in one sentence, outside any hint: the lines pushed in under the colon are the ones it runs, and Python needs the spaces to know where they end.',
  'input-unseen':'Show a program with `input()` on a page before this one, and what happens when it runs: "The program stops and waits. You type 5, and `guess` holds the text \"5\"." Then ask.',
  'course-page': 'Begin the course with an introduction: {"kind": "introduction", "title", "case", "what", "course"}, with its picture in "before". It asks nothing. The first thing to do comes after it.',
  'two-new-in-code': 'Bring one new thing on this page. For the other, add two pages after it: an explanation that shows it at work, and a question on it: "at": the next page, "new": true.',
  'asked-before-shown': 'Add an explanation before it that shows a whole example of exactly this, one line for each move: "at": this page, "new": true. Keep this page as it is.',
  'move-not-shown': 'Add a worked example before it, on other numbers, that does exactly this, one line for each step with its reason beside it: {"at": this page, "new": true, "kind": "text", "body"}. Keep this page as it is.',
  'alone-too-soon': 'Keep this program whole, and take nothing out of it. Add a page before it where they write only that part, with the rest of the program there: {"at": this page, "new": true, "kind": "run-code", "prompt", "language", "code": the program with that part as ___, "holes": [{"answer": that part, at most 24 letters, "others": [{"put": a mistake people make, "say": what the program then does}]}]}.',
} as const
type LessonCode = keyof typeof lessonFixes

/** Of the checks on teaching, those that say a page is wrong or cannot be finished. */
const WRONG: ReadonlySet<string> = new Set(['workspace-not-alone', 'not-asked-for', 'goal-unsaid', 'not-drawn', 'pairs-overlap', 'idle-line', 'which-first', 'clues-in-english', 'nothing-to-see',
  'part-not-there', 'mark-not-there', 'code-not-shown', 'not-on-the-page', 'nothing-to-do', 'false-sum', 'wrong-reply', 'python-error', 'not-code', 'drawing-wrong', 'picture-claim', 'picture-false', 'kind-not-offered', 'introduction-place', 'orders-steps', 'lines-not-drawn'] satisfies (LessonCode | keyof typeof craftFixes | 'introduction-place')[])
/** A lesson would be better without this fault, and a learner gets through it all the same. */
export const isOnlyTeaching = (code = '') => (code in lessonFixes || code in craftFixes) && !WRONG.has(code)

const makesFunction = (page: PageDoc) => /\bdef \w+\(|\bfunction \w+\(/.test(JSON.stringify(page.input).replaceAll('\\n', ' '))

/** Words a subject's writers use without noticing. Only ones that mean little else, so an ordinary sentence never trips. */
const SPECIAL: Partial<Record<string, string>> = {
  coding: `algorithm, API, argument, array, assignment operator, asynchronous, boolean, bytecode, callback, class, compile, compiler, compiled, concatenate, concatenation, conditional, constructor, data type, debug, declaration, declare, dependency, encapsulation, exception, execute, expression, float, floating-point, framework, function, garbage collection, generic, IDE, immutable, increment, index, inheritance, initialize, initialise, instance, instantiate, integer, interface, iterate, iteration, JDK, JRE, JVM, keyword, literal, loop, method, modifier, mutable, namespace, nested, null, object-oriented, operator, overload, override, package, parameter, parse, pointer, polymorphism, primitive, recursion, reference type, repository, runtime, scope, script, SDK, statement, static, string, terminal, tuple, variable, whitespace`,
  maths: `asymptote, coefficient, constant term, denominator, derivative, discriminant, domain, eliminate, factorise, factorize, gradient, hypotenuse, integral, integer, intercept, inverse, irrational, isolate, linear, logarithm, numerator, parabola, perpendicular, polynomial, quadratic, quotient, radian, radical, range, reciprocal, scalar, slope, standard deviation, substitute, theorem, trinomial, vector, vertex, vertices`,
  science: `activation energy, aerobic, anaerobic, ATP, NADPH, NADP, catalyst, chlorophyll, chloroplast, covalent, diffusion, electronegativity, enzyme, equilibrium, glucose, homeostasis, inertia, ion, ionic, isotope, meiosis, mitochondria, mitosis, molecule, momentum, organelle, osmosis, oxidation, photolysis, photon, polymer, reactant, reagent, stomata, stroma, substrate, thylakoid, transpiration, turgor, valence, vector, voltage, xylem, phloem`,
  history: `annex, annexed, annexation, armistice, autocracy, blockade, bourgeoisie, coalition, colonialism, communism, conscription, coup, diplomacy, embargo, fascism, hegemony, ideology, imperialism, inflation, mandate, militarism, mobilise, mobilize, mobilisation, mobilization, nationalism, nationalist, neutrality, proletariat, propaganda, protectorate, ratify, reparations, secession, socialism, sovereignty, successor state, suffrage, tariff, ultimatum`,
  language: `accusative, adjective, adverb, article, clause, conjugate, conjugation, conjunction, dative, declension, gerund, imperative, imperfect, infinitive, intransitive, noun, participle, plural, possessive, predicate, preposition, preterite, pronoun, reflexive, singular, subjunctive, tense, transitive`,
}
const specialOf = (subject: string) => (SPECIAL[subject] ?? '').split(',').map(word => word.trim()).filter(Boolean)
/** Special words that a level brings along, so that nobody at university is told what a denominator is. */
const BROUGHT: Partial<Record<string, string>> = {
  coding: 'argument, array, boolean, class, debug, declare, float, function, increment, index, integer, loop, method, parameter, print, script, statement, string, terminal, variable, whitespace',
  maths: 'coefficient, denominator, domain, factorise, factorize, hypotenuse, integer, linear, numerator, perpendicular, quadratic, quotient, range, reciprocal',
  science: 'chlorophyll, glucose, molecule, voltage', history: 'inflation, propaganda', language: 'adjective, adverb, noun, plural, singular, tense, preposition',
}
/** Code is new to most people at any school, so only the words of somebody who writes it already count there. */
function broughtBy({ level, subject }: Pick<Plan, 'level' | 'subject'>): string[] {
  if (level === 'professional' || level === 'advanced' || (level === 'university' && subject !== 'coding')) return specialOf(subject)
  const some = subject === 'coding' ? level === 'intermediate' : level === 'high-school' || level === 'intermediate' || level === 'university'
  return some && subject in BROUGHT ? BROUGHT[subject]!.split(', ') : []
}
/** The words a page sets in bold, as it does with a new one. A number, a sign, a whole sentence and the unit of what is
 *  explained are not words to learn one by one. */
const boldIn = (page: PageDoc) => [...saidIn(page).matchAll(/\*\*([^*\n]+)\*\*/g)]
  .map(([, said]) => said!.replace(/\s*\([^)]*\)/g, '').replace(/^[\s"'“‘]+|[\s"'”’.,:;?!]+$/g, ''))
  .filter(said => /\p{L}{2}/u.test(said) && !/[\d→=]/.test(said) && said.split(/\s+/).length < 5 && !UNIT.test(said))
const UNIT = /^(?:amp(?:ere)?s?|volts?|ohms?|watts?|joules?|newtons?|pascals?|hertz|kelvins?|coulombs?|moles?|met(?:re|er)s?|grams?|lit(?:re|er)s?|seconds?)$/i
const NEW_ON_A_PAGE = 2
/** Words of a program, which are read in it and not learned one by one. */
const IN_CODE = /^(?:True|False|None|true|false|null|def|return|if|elif|else|for|while|in|and|or|not|break|continue|int|str|float|input|print|range|len|class|new|void|public|static|const|let|var)$/
/** Forms of one word: "compile" was explained, so "compiled" and "compiler" are fair. */
/** The words of what the learner is said to know already: "knows lists and loops" makes list and loop known. A clause
 *  that says they do not know it gives none. */
export const saysKnown = (learner = '') => learner.split(/[.;,!?]|\bbut\b/i)
  .filter(clause => !/\b(?:never|not|no|nothing|none|new to|without|n't)\b|n't\b/i.test(clause))
  .flatMap(clause => clause.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? [])
/** "Eliminates" and "elimination" are one word; "range" and "ranger" are two. */
const sameWord = (one: string, other: string) => {
  const [a, b] = [root(one), root(other)]
  return a === b || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a)))
}
const root = (word: string) => word.toLowerCase().replace(/(?:isation|ization|ations?|ations|ism|ist|ised|ized|ise|ize|ing|ed|er|es|s|e|y|ion)$/, '')

/** The pages where a learner writes some of it. Subjects not named here have other ways to be done by hand. */
const MAKES: Partial<Record<string, readonly string[]>> = { coding: CODE_TASKS }
const PICTURED = /\b(?:look(?:ing)? at|see|find [^.?!]{1,40} on) (?:the|a|this) (?:map|picture|diagram|photo|chart|drawing)\b/i

const SHOWS = /\b(?:print(?:ln)?|console\.log)\s*\(/
/** A line that shows or stores fixed words: `print("Hi")`, `colour = "blue"`. */
const FIXED = /^(?:(?<does>print)\(\s*["'](?<shows>[^"']*)["']\s*\)|(?<name>\w+)\s*=\s*["'](?<holds>[^"']*)["'];?)$/
/** The question gives a rule for the order: "Print them from A to C." */
const SAYS_ORDER = /\bfrom \S+ (?:up |down )?to\b|\balphabet|\b(?:smallest|largest|shortest|longest|earliest|oldest|youngest|lowest|highest)\b/i
const STEPS = /\b(?:steps?|moves|method|checklist)\b/i
/** Words that make the longer of two answers another one: "bright" and "not bright", "faster" and "much faster". */
const TURNS = /^(?:no|not|never|less|more|much|only|un\w+|half|twice|both|neither|without)$/
const MEANINGS = /\bmatch (?:each|the|every) (?:words?|terms?|names?|quantit(?:y|ies)|descriptions?|meanings?|definitions?)\b/i

function codeExplanation(page: PageDoc): string {
  if (page.kind !== 'write-code' && page.kind !== 'workspace') return ''
  const teach = (page.input as { teach?: unknown })?.teach
  return typeof teach === 'string' ? teach.trim() : ''
}

/** What each page of a lesson explains, by the page's number, in the words of its author. */
export const explanationsIn = (pages: readonly PageDoc[]) => pages.flatMap((page, at) => {
  const field = page.kind === 'text' ? 'body' : 'teach'
  const said = page.kind === 'text' ? (page.input as { body?: unknown }).body : codeExplanation(page)
  return typeof said === 'string' && said.trim() ? [{ at, field, said: said.trim() }] : []
})

function showsSolution(page: PageDoc, teach: string) {
  const { code, solution } = page.input as { code?: unknown; solution?: unknown }
  if (typeof solution !== 'string' || !solution.trim()) return false
  const answer = solution.trim()
  if (typeof code === 'string' && code.trim() === answer) return true
  return teach.includes('`' + answer + '`') || readTeach(teach).some(block => block.type === 'code' && block.code.trim() === answer)
}


/** Replies of one lesson that only ask, and that only ask or point, from which they are sent back. */
const ONLY_ASKING = 2
const ONLY_POINTING = 3
/** The language the course is written in. One that teaches Spanish to somebody who speaks English is in English. */
export const planInEnglish = (plan: Pick<Plan, 'goal' | 'lessons'>) => inEnglish([plan.goal, ...plan.lessons.map(({ can }) => can)].join('\n'))

/** Two short ones can stand in a sentence. More, or two long ones, is a calculation told instead of shown. */
/** The most told pages that stand in a row, one idea each. */
const TOLD_IN_A_ROW = 3
/** Told pages in a row, as the explanations they are: a run holds up to three pages and `TELLING.most` words together. */
function readingRuns(pages: readonly PageDoc[]): PageDoc[][] {
  const runs: PageDoc[][] = []
  const words = (run: readonly PageDoc[]) => run.reduce((sum, page) => sum + wordCount(proseOf(saidIn(page))), 0)
  pages.forEach((page, n) => {
    if (page.kind !== 'text') return
    const last = runs.at(-1)
    if (last && last.at(-1) === pages[n - 1] && last.length < TOLD_IN_A_ROW && words([...last, page]) <= TELLING.most) last.push(page)
    else runs.push([page])
  })
  return runs
}

const tooManyEquations = (equations: readonly string[]) => equations.length > 2 || equations.filter(one => one.replace(/\s/g, '').length > 5).length > 1

/** What Syntax sees in a new lesson that only the plan can show: words nobody explained, and lessons that all go the same way. */
/** Words that are about lines on a graph, which a lesson shows when it has the equation of a line. */
const LINES_MEET = /\bpoints? of intersection\b|\bintersect(?:s|ion)?\b|\blines? (?:cross|meet)\b|\bwhere (?:the|two|both) lines\b|\bslope\b|\by-intercept\b|\bgradient\b/i
/** Those new to code, who take in a first lesson slowly. */
/** The most words of a last page that says what the course's job gained. */
const CLOSING_WORDS = 30
/** An equation with both x and y in it: the line the words are about. */
const LINE_EQUATION = /\by\s*=[^"$,;]*\bx\b|\bx\s*[-+]\s*[\d.]*\s*y\s*=|\d\s*x\s*[-+]\s*[\d.]*\s*y\s*=/
/** A line ending in a colon with a line pushed in under it. */
const BLOCK = /:[ \t]*(?:#.*)?\n[ \t]+\S/
/** Words that say why lines are pushed in. */
const PUSHED_IN = /\bindent|\bspaces\b|\bpushed in\b|\bpush(?:es|ed)? (?:it|them|the lines?|lines?) in\b|\bcolon\b|\blines? (?:under|below) (?:it|the)\b/i
/** Every program a page shows or wants, and the code in its words. */
const programsOn = (page: PageDoc) => {
  const input = (page.input ?? {}) as Record<string, unknown>
  const fenced = (text: unknown) => (typeof text === 'string' ? [...text.matchAll(/```\w*\n([\s\S]*?)```/g)].map(([, code]) => code!) : [])
  const figures = (page.before ?? []).map(part => ('figure' in part ? (part.figure as { code?: unknown }).code : undefined))
  // A hole is read with its answer in it.
  const holes = Array.isArray(input.holes) ? input.holes.map(hole => String((hole as { answer?: unknown })?.answer ?? '')) : []
  const code = typeof input.code === 'string' ? input.code.replace(/_{3,}/g, () => holes.shift() ?? '___') : input.code
  return [code, input.solution, input.above, ...figures, ...fenced(input.body), ...fenced(input.prompt)].filter((one): one is string => typeof one === 'string').join('\n')
}
/** The ideas a program brings besides print: `for` with `range()` is one, a function made and called is one, and a
 *  name given a value comes free. */
const ideasIn = (code: string) => {
  const made = new Set([...code.matchAll(/\bdef\s+([A-Za-z_]\w*)/g)].map(([, name]) => name!))
  const calls = [...code.matchAll(/(?<![\w.])([a-z_]*[a-z]\w*)\s*\(/g)].map(([, name]) => name!)
  const ideaOf = (word: string) => (['for', 'while', 'range'].includes(word) ? 'a loop' : ['if', 'elif', 'else'].includes(word) ? '`if`' : word === 'def' || word === 'return' || made.has(word) ? 'a function' : ['int', 'float', 'str'].includes(word) ? 'turning text into a number' : word === 'print' ? null : `\`${word}\``)
  // int(input()) reads a number: one idea.
  const reads = /\b(?:int|float)\s*\(\s*input\s*\(/.test(code)
  const words = [...calls.filter(call => !(reads && ['int', 'float'].includes(call))), ...[...code.matchAll(/^\s*(if|elif|else|for|while|def|return|import)\b/gm)].map(([, word]) => word!)]
  return [...words.map(ideaOf), ...nestedIn(code)].filter((idea): idea is string => !!idea)
}
/** A check or loop inside a check or loop is an idea of its own: each part was seen, and never the one inside the other. */
function nestedIn(code: string): string[] {
  return nestedLines(code).map(({ idea }) => idea)
}
/** Each line that opens a check or loop inside another, with that idea. */
function nestedLines(code: string): { at: number; idea: string }[] {
  const named = (word: string) => (['for', 'while'].includes(word) ? 'a loop' : ['if', 'elif', 'else'].includes(word) ? 'an `if`' : '')
  /** The blocks the line stands in, outermost first. */
  let open: { depth: number; idea: string }[] = []
  return code.split('\n').flatMap((line, at) => {
    if (!line.trim()) return []
    const depth = /^\s*/.exec(line)![0].length
    open = open.filter(one => one.depth < depth)
    const header = /^\s*(if|elif|else|for|while|def|class)\b/.exec(line)?.[1]
    if (!header) return []
    const outer = open.at(-1)?.idea
    open.push({ depth, idea: named(header) })
    return named(header) && outer ? [{ at, idea: `${named(header)} inside ${outer}` }] : []
  })
}

const codeLines = (code: unknown) => (typeof code === 'string' ? code.split('\n').map(line => line.trim()).filter(Boolean) : [])
/** A program to write where all but one line stands there already: it is done together. */
function oneLine({ input }: PageDoc) {
  const { code, above, solution } = input as { code?: unknown; above?: unknown; solution?: unknown }
  const given = new Set([...codeLines(code), ...codeLines(above)])
  return codeLines(solution).filter(line => !given.has(line)).length <= 1
}
/** For each page of a lesson of code: what it brings that no page before showed, and what it has them write alone that
 *  no page before had them write with the rest of the program there. */
function codeIdeas(course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc) {
  // The introduction's picture shows where the course goes, and teaches nothing.
  const before = (course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages).filter(page => page.kind !== 'introduction')
  const ideas = (page: PageDoc) => [...new Set(ideasIn(programsOn(page)))]
  const reading = (page: PageDoc) => isReading(page) || page.kind === 'read-code'
  const seen = new Set(before.flatMap(ideas))
  /** What they have done on a page where the rest of the program stood there. */
  const done = new Set(before.filter(page => !reading(page)).flatMap(ideas))
  return lesson.pages.flatMap((page, n) => {
    if (page.kind === 'introduction') return []
    const unseen = ideas(page).filter(idea => !seen.has(idea))
    // A part met inside another for the first time is one new thing, not two.
    const fresh = unseen.filter(idea => !idea.includes(' inside ') || !unseen.some(part => !part.includes(' inside ') && idea.includes(part)))
    const alone = page.kind === 'write-code' && !oneLine(page) && !wordCount(codeExplanation(page)) && !shownWhole(page, [...before, ...lesson.pages.slice(0, n)]) ? ideas(page).filter(idea => !done.has(idea) && !fresh.includes(idea)) : []
    for (const idea of ideas(page)) { seen.add(idea); if (!reading(page)) done.add(idea) }
    return [{ n, fresh, alone, reads: reading(page) }]
  })
}

/** What the missing line begins with or uses, in code: " It starts with `while`." The names of ideas are words a
 *  learner may not have met. */
function startOf(line: string): string {
  const word = /^\s*(if|elif|else|while|for|def|return|import|from)\b/.exec(line)?.[1]
  if (word) return ` It starts with \`${word}\`.`
  const call = [...line.matchAll(/(?<![\w.])([a-z_][\w.]*)\s*\(/g)].map(([, name]) => name!).find(name => !['int', 'float', 'str', 'print'].includes(name))
  return call ? ` It uses \`${call}\`.` : ''
}
const COMMENT: Partial<Record<string, string>> = { python: '#', javascript: '//', typescript: '//' }
/** The most pages Syntax adds to a lesson by itself. */
const MOST_PRACTICE = 2

/** What one line of Python does, said of that line alone. */
export function lineDoes(line: string): string {
  const said = line.trim()
  const code = (text: string) => `\`${text}\``
  let found: RegExpExecArray | null
  if ((found = /^while (.+):$/.exec(said))) return `${code(said)} runs the lines pushed in under it again and again, as long as ${code(found[1]!)} is true.`
  if ((found = /^if (.+):$/.exec(said))) return `${code(said)} runs the lines pushed in under it only when ${code(found[1]!)} is true.`
  if ((found = /^elif (.+):$/.exec(said))) return `${code(said)} is asked only when the question before it was false, and runs its lines when ${code(found[1]!)} is true.`
  if (said === 'else:') return `${code(said)} runs the lines pushed in under it when every question before it was false.`
  if ((found = /^for (\w+) in (.+):$/.exec(said))) return `${code(said)} runs the lines pushed in under it once for each value of ${code(found[2]!)}, with ${code(found[1]!)} holding it.`
  if ((found = /^(\w+) = (int|float)\(input\(.*\)\)$/.exec(said))) return `${code(said)} waits for them to type, and keeps what they typed in ${code(found[1]!)} as a number.`
  if ((found = /^(\w+) = input\(.*\)$/.exec(said))) return `${code(said)} waits for them to type, and keeps what they typed in ${code(found[1]!)} as text.`
  if ((found = /^import (\w+)$/.exec(said))) return `${code(said)} lets the program use ${code(found[1]!)}.`
  if ((found = /^print\((.+)\)$/.exec(said))) return `${code(said)} shows ${code(found[1]!)} on the screen.`
  if ((found = /^(\w+) = (.+)$/.exec(said))) return `${code(said)} keeps ${code(found[2]!)} in ${code(found[1]!)}.`
  return `${code(said)} is the line that was missing, and with it the program does what the tests ask.`
}

/** A line as it reads with its words and numbers left out: `print("Too low")` and `print("Lower")` are one line. */
const shapeOf = (line: string) => line.trim().replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""').replace(/\b\d+(?:\.\d+)?\b/g, '0')
/** The programs a page shows to be read: in its words, in its picture, or as the program of a read-code page. */
function shownOn(page: PageDoc): string[] {
  const input = (page.input ?? {}) as Record<string, unknown>
  const fenced = (text: unknown) => (typeof text === 'string' ? [...text.matchAll(/```\w*\n([\s\S]*?)```/g)].map(([, code]) => code!.replace(/\n$/, '')) : [])
  const figures = (page.before ?? []).flatMap(part => ('figure' in part && typeof (part.figure as { code?: unknown }).code === 'string' ? [(part.figure as { code: string }).code] : []))
  return [...fenced(input.body), ...figures, ...(page.kind === 'read-code' && typeof input.code === 'string' ? [input.code] : [])]
}
/** A few lines to write that a page before showed whole are read, not met for the first time: no page between is needed. */
function shownWhole(page: PageDoc, before: readonly PageDoc[]): boolean {
  const input = page.input as { code?: string; above?: string; solution?: string }
  const given = new Set([...codeLines(input.code), ...codeLines(input.above)].map(shapeOf))
  const lines = (input.solution ?? '').split('\n').filter(line => line.trim() && !given.has(shapeOf(line)))
  return lines.length <= 3 && before.some(one => shownOn(one).some(program => {
    const shown = new Set(program.split('\n').map(shapeOf))
    return lines.every(line => shown.has(shapeOf(line)))
  }))
}

/** Runs a program as a page would, so that a page Syntax makes has tests its own answer passes. */
export type Runs = (task: { language: string; tests: { types?: readonly string[] }[] }, code: string) => { stopped: unknown; more: boolean; tests: { printed: string | null; stopped: unknown }[] }

/** The lines of `program` to leave for them, one a page, so that every idea in `left` is written once. */
function linesFor(program: string, left: readonly string[], given: ReadonlySet<string> = new Set()): { at: number; idea: string }[] | null {
  const lines = program.split('\n')
  const nested = nestedLines(program)
  const carried = lines.map((line, i) => (!line.trim() || given.has(line.trim()) ? [] : [...new Set([...ideasIn(line), ...nested.filter(one => one.at === i).map(one => one.idea)])]))
  let wanted = [...left]
  const found: { at: number; idea: string }[] = []
  while (wanted.length) {
    const counts = carried.map(ideas => ideas.filter(idea => wanted.includes(idea)).length)
    const at = counts.indexOf(Math.max(...counts))
    if (found.length >= MOST_PRACTICE || !counts[at]) return null
    found.push({ at, idea: carried[at]!.filter(one => wanted.includes(one)).sort((a, b) => b.length - a.length)[0]! })
    wanted = wanted.filter(one => !carried[at]!.includes(one))
  }
  return found
}

/**
 * Where a page has them write alone what no page had them write with the rest of the program there, the page that was
 * missing. It practises on the program they read on a page before, with the line that does it left for them, so that
 * the page after still needs them to think; where no such program runs, on the program of the page itself. Null where
 * it cannot be made.
 */
export function withPractice(plan: Pick<Plan, 'subject'>, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc, run?: Runs): { pages: PageDoc[]; notes: string[] } | null {
  if (plan.subject !== 'coding') return null
  const wanted = codeIdeas(course, lesson).filter(({ alone }) => alone.length)
  if (!wanted.length) return null
  const earlier = (course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages)
  const made = new Map<number, { page: PageDoc; line: string; idea: string; from: number | null }[]>()
  for (const { n, alone } of wanted) {
    const page = lesson.pages[n]!
    const input = page.input as { prompt?: string; language?: string; above?: string; below?: string; code?: string; solution?: string; tests?: { types?: string[] }[]; why?: string }
    const mark = COMMENT[input.language ?? '']
    if (!mark || typeof input.solution !== 'string' || !Array.isArray(input.tests)) return null
    const make = (program: string, at: { at: number; idea: string }[], tests: unknown[], from: number | null, extra: object) => at.map(({ at, idea }, k) => {
      const lines = program.split('\n')
      const indent = /^\s*/.exec(lines[at]!)![0]
      return { line: lines[at]!.trim(), idea, from, page: { id: `${page.id}-practice-${k + 1}`, kind: 'write-code', input: {
        prompt: `Write the missing line.${startOf(lines[at]!)}`, language: input.language, ...extra,
        code: lines.map((line, i) => (i === at ? `${indent}${mark} Write this line` : line)).join('\n'),
        solution: program, tests, why: lineDoes(lines[at]!),
      } } as PageDoc }
    })
    // The program they read, newest first: the one they know, so the page after it is still theirs to work out.
    const read = run ? [...lesson.pages.slice(0, n).map((one, at) => ({ one, at })).reverse(), ...earlier.map(one => ({ one, at: null })).reverse()] : []
    let pages: ReturnType<typeof make> | null = null
    for (const { one, at } of read) {
      for (const program of shownOn(one)) {
        const lines = linesFor(program, alone)
        if (!lines || program.trim() === input.solution.trim()) continue
        // Each of the page's own tests that the program runs to its end with, and what it prints then.
        const asks = /\binput\s*\(/.test(program)
        // What the page after it types, and the same with its last answer one the program knows, so that a game ends.
        const numbers = [...new Set(program.match(/(?<![\w.])\d+(?![\w.])/g) ?? [])]
        const typed = asks ? [...new Set(input.tests.flatMap(test => (test.types?.length ? [test.types, ...numbers.map(number => [...test.types!.slice(0, -1), number])] : [])).map(types => JSON.stringify(types)))].slice(0, 8).map(types => JSON.parse(types) as string[]) : [[]]
        const tests = typed.flatMap(types => {
          const ran = run!({ language: input.language!, tests: [types.length ? { types } : {}] }, program)
          const printed = ran.tests[0]?.printed
          return !ran.stopped && !ran.more && !ran.tests[0]?.stopped && printed ? [{ ...(types.length ? { types } : {}), prints: printed }] : []
        }).filter((test, i, all) => all.findIndex(one => one.prints === test.prints) === i).slice(0, 3)
        if (tests.length) { pages = make(program, lines, tests, at, {}); break }
      }
      if (pages) break
    }
    if (!pages) {
      const given = new Set([...codeLines(input.code), ...codeLines(input.above)])
      const lines = linesFor(input.solution, alone, given)
      if (!lines) return null
      pages = make(input.solution, lines, input.tests, n, { ...(input.above ? { above: input.above } : {}), ...(input.below ? { below: input.below } : {}) })
    }
    made.set(n, pages)
  }
  const pages = lesson.pages.flatMap((page, n) => [...(made.get(n) ?? []).map(one => one.page), page])
  const notes = [...made].flatMap(([n, list]) => list.map(({ page, line, idea, from }) => {
    const source = from === n ? 'the program of the page after it' : from === null ? 'a program they read in a lesson before' : `the program they read on page ${pages.indexOf(lesson.pages[from]!) + 1}`
    return `Page ${pages.indexOf(page) + 1}: Syntax added this page, because no page had them write ${idea} with the rest of the program there. It is ${source}, with \`${line}\` left for them to write. Say its question in your own words if you like, with "at".`
  }))
  return { pages, notes }
}

/** "the loop above": a page that speaks of a program it does not hold. */
const REFERS_ABOVE = /\b(?:the|this|that)\s+(?:\w+\s+)?(?:program|code|loop|lines?|function|game|example)\s+above\b/i

/**
 * A question that speaks of "the loop above" with no program on its page gets the program it speaks of, from a page
 * before it in the lesson: the one that holds most of what the question names, and the newest of those.
 */
export function withProgramAbove(pages: readonly PageDoc[]): { pages: PageDoc[]; notes: string[] } {
  const notes: string[] = []
  const filled = (page: PageDoc) => {
    const input = (page.input ?? {}) as { code?: unknown; holes?: { answer?: unknown }[] }
    const holes = (input.holes ?? []).map(hole => String(hole?.answer ?? ''))
    return page.kind === 'run-code' && typeof input.code === 'string' ? [input.code.replace(/_{3,}/g, () => holes.shift() ?? '___')] : []
  }
  const out = pages.map((page, n) => {
    const input = (page.input ?? {}) as { prompt?: unknown; body?: unknown; choices?: { label?: unknown }[]; language?: unknown }
    const said = [input.prompt, input.body].filter((one): one is string => typeof one === 'string').join('\n')
    const refers = REFERS_ABOVE.exec(said)
    if (!refers || programsOn(page).trim()) return page
    // What the question names: its bits of code, and each thing its choices list.
    const named = [...new Set([...said.matchAll(/`([^`\n]+)`/g)].map(([, one]) => one!).concat((input.choices ?? []).flatMap(choice => String(choice?.label ?? '').split(/,\s*/)).map(one => one.trim()).filter(one => one.length > 1)))]
    const found = pages.slice(0, n).map((one, at) => ({ at, programs: [...shownOn(one), ...filled(one)] })).reverse()
      // "the loop above" is a program with a loop in it, and "the function above" one that makes a function.
      .flatMap(({ at, programs }) => programs.filter(code => !/loop/i.test(refers[0]) || /^\s*(?:while|for)\b/m.test(code)).filter(code => !/function/i.test(refers[0]) || /^\s*def\b/m.test(code)).map(code => ({ at, code, score: named.filter(one => code.includes(one)).length })))
      .sort((a, b) => b.score - a.score)[0]
    if (!found || (named.length && !found.score)) return page
    notes.push(`Page ${n + 1}: Syntax put the program of page ${found.at + 1} above its question, because it speaks of "${refers[0]}".`)
    return { ...page, before: [...(page.before ?? []), { figure: { type: 'code', language: typeof input.language === 'string' ? input.language : 'python', code: found.code } }] } as PageDoc
  })
  return { pages: out, notes }
}

const BEFORE_DIVIDING = /\b(?:stops?|stopped|stopping) before dividing(?: both sides)?(?: by)? \$?(-?\d+(?:\.\d+)?)\$?|\bforg[eo]t to divide(?: both sides)?(?: by)? \$?(-?\d+(?:\.\d+)?)\$?/i
/** "not adding $2$ and $3$": what the person did to two numbers that had to be multiplied. */
const ADDED_INSTEAD = /\b(?:not|added|adds|adding)(?: adding)? \$?(\d+(?:\.\d+)?)\$? (?:and|to) \$?(\d+(?:\.\d+)?)\$?/i
/** What the sum in `why` comes to when the two numbers it multiplies are added, or NaN when it doesn't multiply them. */
function addedInstead(why: string, a: string, b: string): number {
  const sum = /\$([^$=]+)=/.exec(why)?.[1]
  const times = sum && [`${a}(${b})`, `${b}(${a})`, ...[[a, b], [b, a]].flatMap(([one, two]) => [`${one} \\times ${two}`, `${one} \\cdot ${two}`])].find(said => sum.includes(said))
  const made = times ? readMaths(sum.replace(times, `(${a}+${b})`), false) : null
  const value = made && !made.letters.length ? valueAt(made, {}) : null
  return value?.real ? value.n : NaN
}
const ONLY_MEANS = /^(?:that|this|it)(?:'s| is)?\s+(?:would|could|might)\s+(?:mean|make|give|be)\b|^(?:that|this) means\b/i
const DOING = /\b(?:you|add|added|adds|subtract|took|take|takes|multipl|divid|forgot|left|leaves|put|swap|used|uses|count|mix|flip|chang|drop|skip|stop|kept|keep|work|plug|replac|moved|read|cancel|doubl|halv|squar)\w*/i

/**
 * The replies to a typed answer that name something the person cannot have done to get it: "stops before dividing by
 * 7" said of 7, where stopping there gives 14; or one that only says what the answer would mean. Each goes, and the
 * learner who types it is told what any wrong answer is told.
 */
export function withoutFalseReplies(pages: readonly PageDoc[]): { pages: PageDoc[]; notes: string[] } {
  const notes: string[] = []
  const out = pages.map((page, n) => {
    const input = (page.input ?? {}) as { sameAs?: unknown; mistakes?: { entry?: unknown; say?: unknown }[]; whyRight?: unknown }
    if (page.kind !== 'keypad' || !Array.isArray(input.mistakes)) return page
    const answer = Number(input.sameAs)
    const kept = input.mistakes.filter(mistake => {
      const say = String(mistake?.say ?? '').trim(), entry = Number(mistake?.entry)
      const divided = BEFORE_DIVIDING.exec(say)
      const by = divided ? Number(divided[1] ?? divided[2]) : NaN
      if (divided && Number.isFinite(answer) && Number.isFinite(entry) && Math.abs(entry - answer * by) > 1e-9) {
        notes.push(`Page ${n + 1}: Syntax took out the reply to ${mistake.entry}, because stopping before dividing by ${by} gives ${answer * by}, not ${mistake.entry}.`)
        return false
      }
      const added = ADDED_INSTEAD.exec(say)
      const comes = added ? addedInstead(String(input.whyRight ?? ''), added[1]!, added[2]!) : NaN
      if (Number.isFinite(comes) && Number.isFinite(entry) && Math.abs(entry - comes) > 1e-9) {
        notes.push(`Page ${n + 1}: Syntax took out the reply to ${mistake.entry}, because adding ${added![1]} and ${added![2]} gives ${comes}, not ${mistake.entry}.`)
        return false
      }
      if (ONLY_MEANS.test(say) && !DOING.test(say.split(/[.;]/)[0]!)) {
        notes.push(`Page ${n + 1}: Syntax took out the reply to ${mistake.entry}, because it says what the answer would mean and not what they did to get it.`)
        return false
      }
      return true
    })
    return kept.length === input.mistakes.length ? page : { ...page, input: { ...input, mistakes: kept } } as PageDoc
  })
  return { pages: out, notes }
}

/** The levels that take moves of school algebra as new, and show each in a worked example before asking for it. */
const SHOWS_MOVES: readonly (Level | undefined)[] = [undefined, 'elementary', 'middle-school', 'high-school', 'beginner', 'intermediate']

/** The first page of the lesson that asks for each move no worked example before it showed, in this lesson or one before. */
export function movesNotShown(plan: Pick<Plan, 'subject' | 'level'>, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc): { n: number; move: Move; line: string; asks: Move[] }[] {
  if (plan.subject !== 'maths' || !SHOWS_MOVES.includes(plan.level)) return []
  const shown = new Set((course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages).flatMap(page => Object.values(movesOn(page)).flat().map(({ move }) => move)))
  const found: { n: number; move: Move; line: string; asks: Move[] }[] = []
  lesson.pages.forEach((page, n) => {
    const { shows, asks } = movesOn(page)
    for (const { move, line } of asks) if (!shown.has(move)) {
      found.push({ n, move, line, asks: asks.map(one => one.move) })
      shown.add(move)
    }
    for (const { move } of shows) shown.add(move)
  })
  return found
}

const LETTER = /(?<![a-zA-Z\\])[a-z](?![a-zA-Z])/g
/** Each equation the pages hold, in their maths or in their lines of working. */
function mathsIn(value: unknown): string[] {
  if (typeof value === 'string') return value.includes('$') ? [...value.matchAll(/\$([^$]+)\$/g)].map(([, one]) => one!) : [value]
  return value && typeof value === 'object' ? Object.values(value).flatMap(mathsIn) : []
}
const equationsOf = (pages: readonly PageDoc[]) => pages.flatMap(page => mathsIn(page.input)).map(equationIn).filter(one => !!one)

/**
 * The lesson with a worked example Syntax writes before each question that asks for a move no example showed: another
 * pair of equations of the same kind, solved with the question's own moves, each line with its proved reason. Null when
 * one of them cannot be made, and the AI is asked for it.
 */
export function withWorked(plan: Pick<Plan, 'subject' | 'level'>, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc): { pages: PageDoc[]; notes: string[] } | null {
  const missing = movesNotShown(plan, course, lesson)
  if (!missing.length) return null
  const avoid = equationsOf([...(course?.lessons ?? []).flatMap(one => one.pages), ...lesson.pages])
  const made = new Map<number, { page: PageDoc; because: Move }>()
  for (const { n, move, line, asks } of missing) {
    if (made.has(n)) continue
    const method = methodFor(asks)
    if (!method) return null
    const all = [...new Set(equationsOf([lesson.pages[n]!]).flatMap(one => `${one.left} ${one.right}`.match(LETTER) ?? []))]
    const [first, second] = ['x', 'y'].every(one => all.includes(one)) ? ['x', 'y'] : all.sort()
    if (!first || !second) return null
    const other = (one: string) => (one === first ? second : first)
    // The letter found first, and the one that goes, read from the question's own line.
    const equation = equationIn(line)!
    const inLine = [...new Set(`${equation.left} ${equation.right}`.match(LETTER) ?? [])]
    const alone = /^\s*([a-z])\s*$/.exec(equation.left)?.[1]
    const letters: [string, string] = move === 'letter-alone' && alone ? [alone, other(alone)]
      : inLine.length === 1 && move === 'put-in' ? [other(inLine[0]!), inLine[0]!]
      : inLine.length === 1 ? [inLine[0]!, other(inLine[0]!)]
      : [first, second]
    const example = workedExample(method, letters, avoid)
    if (!example) return null
    made.set(n, { because: move, page: { id: `${lesson.pages[n]!.id}-worked`, kind: 'text', input: { title: example.title, body: example.body } } as PageDoc })
    avoid.push(...equationsOf([made.get(n)!.page]))
  }
  const pages = lesson.pages.flatMap((page, n) => [...(made.has(n) ? [made.get(n)!.page] : []), page])
  const notes = [...made].map(([n, { page, because }]) => `Page ${pages.indexOf(page) + 1}: Syntax added a worked example, because page ${pages.indexOf(lesson.pages[n]!) + 1} has them ${MOVE_SAID[because]} and no example before it did. It is another pair of equations solved the same way, with the reason beside each line. Say it in your own words if you like, with "at".`)
  return { pages, notes }
}

export function lessonProblems(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc, extra: readonly PlannedWord[] = [], offers: Offers = ALL_OFFERED): Problem[] {
  const problems: Problem[] = []
  const add = (page: number | null, code: LessonCode, message: string) => void problems.push({ at: page === null ? 'pages' : `pages[${page}]`, code, message, fix: wordsFor(lessonFixes[code], offers) })
  const at = plan.lessons.findIndex(one => one.id === lesson.id)
  const own = plan.lessons[at]
  const { pages } = lesson
  const opening = at === 0 && !(course?.lessons ?? []).some(one => one.id !== lesson.id)

  const alone = pages.some(page => ALONE.includes(page.kind))
  if (alone && pages.length > 1) add(null, 'workspace-not-alone', `A workspace fills the screen and is a whole lesson, and this lesson has ${pages.length} pages.`)
  const guided = pages.some(page => wordCount(codeExplanation(page)) > 0)
  if (!alone && !guided && pages.length < (opening ? OPENING_PAGES.least : LESSON_PAGES.least)) add(null, 'lesson-short', `This lesson has ${pages.length} pages.`)
  const telling = pages.filter(page => page.kind === 'text').map(page => ({ page, words: wordCount(proseOf(saidIn(page))) }))
  const reading = readingRuns(pages)
  // One explanation given a page for each idea is one page to read.
  const screens = pages.length - telling.length + reading.length
  if (screens > (opening ? OPENING_PAGES.most : LESSON_PAGES.most)) add(null, 'lesson-long', `This lesson has ${screens} pages.`)
  else {
    const words = pages.reduce((sum, page) => sum + wordCount(saidIn(page)), 0)
    if (words > LESSON_WORDS) add(null, 'lesson-long', `This lesson is ${words} words to read, and ${LESSON_WORDS} is the most.`)
  }

  // A lesson ends on one or two sentences about what the course's job gained, after the question that does it alone.
  const closing = (at: number) => at === pages.length - 1 && at > 0 && pages[at]!.kind === 'text' && !isReading(pages[at - 1]!) && wordCount(proseOf(saidIn(pages[at]!))) <= CLOSING_WORDS
  // The goal, done alone at the end, brings nothing new to explain.
  const practice = !!own && own === plan.lessons.at(-1) && at > 0 && !own.words.length
  if (!alone && !guided && !practice && !pages.some(page => isReading(page) || page.kind === 'read-code')) {
    const wonders = plan.lessons.find(one => one.id === lesson.id)?.asks
    add(null, 'not-explained', wonders ? `No page of this lesson answers what they wonder: "${wonders}"` : 'No page of this lesson explains anything.')
  }
  for (const { page, words } of telling) if (words > TELLING.oneIdea) add(pages.indexOf(page), 'says-several', `This page tells ${words} words, and one idea takes about ${TELLING.oneIdea - 5}.`)
  const doing = pages.length - telling.length
  const read = reading.length - (closing(pages.length - 1) ? 1 : 0)
  if (!opening && pages.length >= LESSON_PAGES.least && read > 1 && read >= doing) add(pages.indexOf(reading.at(-1)!.at(-1)!), 'tells-more', `${reading.length} of the ${screens} pages are only for reading.`)
  else for (const [n, page] of pages.entries()) if (n >= TOLD_IN_A_ROW && pages.slice(n - TOLD_IN_A_ROW, n + 1).every(one => one.kind === 'text')) { add(n, 'tells-more', `${TOLD_IN_A_ROW + 1} pages in a row are only for reading.`); break }
  for (const { at, field, said } of explanationsIn(pages)) {
    if (field === 'body' && wordCount(proseOf(said)) < 2) add(at, 'says-nothing', 'This page shows an example, and never says what it is.')
    const aside = /\bthe (?:next|following) question\b|\bthe learners?\b|questionAfterIt/i.exec(said)?.[0]
    if (aside) add(at, 'to-the-writer', `The learner would read "${aside}", which is meant for you.`)
  }
  const lastAsked = pages.reduce((last, page, n) => (!isReading(page) && page.kind !== 'read-code' ? n : last), -1)
  pages.forEach((page, n) => {
    const language = (page.input as { language?: string }).language
    const mismatch = languageProblem(`pages[${n}]`, plan, page.kind, offers, language)
    if (mismatch) problems.push(mismatch)
    const teach = codeExplanation(page)
    const explanation = wordCount(teach), told = wordCount(proseOf(teach))
    if (teach && showsSolution(page, teach)) add(n, 'code-answer-shown', 'The complete solution is already visible in the explanation or starter code.')
    if (told > TELLING.most) add(n, 'telling-long', `The explanation has ${told} words. Use at most ${TELLING.most} in "teach".`)
    const crowded = page.kind === 'text' ? equationsInWords(saidIn(page)).find(tooManyEquations) : undefined
    if (crowded) add(n, 'maths-in-words', `One paragraph has ${crowded.length} equations inside its sentences, from $${crowded[0]}$ to $${crowded.at(-1)}$, so nobody can see the steps.`)
    const asks = isReading(page) || page.kind === 'read-code' || ALONE.includes(page.kind) ? 0 : wordCount(saidIn(page)) - explanation
    const asked = askedOn(page)
    if (page.kind !== 'text' && page.kind !== 'read-code' && page.kind !== 'solve-clues' && !ALONE.includes(page.kind)) {
      const alone = n === lastAsked || page.kind === 'write-code'
      if (askedTooLong(asked, alone) && !(opening && n === 0)) add(n, 'question-long', `This question is ${asked.words} words to read, and ${alone ? QUESTION.alone : QUESTION.most} is the most.`)
      if (asked.late.length) add(n, 'question-not-last', `"${asked.late[0]}" comes after the question.`)
    }
    if (asks > ASKING_WORDS) add(n, 'asking-long', `This page is ${asks} words to read, and ${ASKING_WORDS} is the most.`)
  })

  const asked = pages.filter(page => !isReading(page) && page.kind !== 'read-code')
  const picks = asked.filter(page => page.kind === 'choose-one' || page.kind === 'choose-many')
  // Half, rounded up. The pages to change are named, so that the others need not be sent again: the first one opens the
  // lesson and the last one holds the trap, which a choice does well.
  const mostPicks = Math.ceil(asked.length / 2)
  const middle = [...picks.filter(page => page !== asked[0] && page !== asked.at(-1)), ...picks.filter(page => page === asked[0] || page === asked.at(-1))]
  if (somethingToMake(offers) && asked.length >= 4 && picks.length > mostPicks) for (const page of middle.slice(0, picks.length - mostPicks)) add(pages.indexOf(page), 'mostly-picks', `The learner picks from a list on ${picks.length} of ${asked.length} questions, and ${mostPicks} is the most.`)

  if (plan.subject === 'maths') pages.forEach((page, n) => {
    if (page.kind === 'logic-gates') add(n, 'maths-aside', `A maths lesson does not use ${page.kind} for now.`)
  })
  if (plan.subject !== 'language') pages.forEach((page, n) => {
    if (page.kind === 'match-pairs' && MEANINGS.test(String((page.input as { prompt?: string }).prompt))) add(n, 'asks-meanings', 'This asks which words go with which meaning, and nobody has to think about the thing itself.')
  })
  pages.forEach((page, n) => page.kind === 'change-and-see' && poorToTry(page.input).forEach(({ code, message }) => add(n, code, message)))
  pages.forEach((page, n) => page.kind === 'write-code' && triesOneCase(page.input) && add(n, 'one-case', 'Every test runs the program with the same values, so printing the answer passes without working it out.'))
  pages.forEach((page, n) => {
    const unsaid = page.kind === 'write-code' ? notAskedFor(page) : null
    if (unsaid) add(n, 'not-asked-for', `A test wants "${unsaid}", and the learner is never told so.`)
  })
  const asking = pages.flatMap((page, n) => repliesIn(page).filter(([, said]) => onlyPoints(said)).map(([field, said]) => ({ n, field, said })))
  // One alone is a slip in a good lesson. More are a habit, and the next lesson would have it too.
  if (asking.length >= ONLY_POINTING || asking.filter(({ said }) => onlyAsks(said)).length >= ONLY_ASKING) for (const n of new Set(asking.map(one => one.n))) {
    const here = asking.filter(one => one.n === n)
    add(n, 'only-asks', `${here.map(({ field, said }) => `${field} "${said}"`).join(' and ')} only ${here.length > 1 ? 'ask or point' : 'asks or points'}. The learner is not told what went wrong.`)
  }
  pages.forEach((_, n) => {
    const again = saidAgain(pages, n)
    if (again) add(n, 'same-reason', `"${again.sentence}" explained page ${again.page + 1} already.`)
  })
  if (!planInEnglish(plan)) pages.forEach((page, n) => page.kind === 'solve-clues' && add(n, 'clues-in-english', 'The course is not in English, and the clues and hints of this page would be.'))
  const copied = pages.filter(copiesNumber)
  for (const page of copied.slice(1)) add(pages.indexOf(page), 'copies-number', `The answer stands on the page already, as on page ${pages.indexOf(copied[0]!) + 1}, so the learner copies it.`)
  pages.forEach((page, n) => {
    const lines = page.kind === 'put-in-order' ? ((page.input as { items?: { label?: string }[] }).items ?? []).map(({ label = '' }) => label.replace(/^`+|`+$/g, '').trim()) : []
    const last = lines.at(-1) ?? ''
    // The last line inside a loop is used when the loop goes round again.
    const loops = lines.some(line => /^(?:for|while)\b/.test(line))
    const remark = lines.find(line => /^(?:#\s|\/\/)/.test(line))
    if (remark) add(n, 'idle-line', `"${remark}" is only a note, so it could stand anywhere.`)
    else if (!loops && lines.slice(0, -1).some(line => SHOWS.test(line)) && /^(?:(?:let|var|const|int|double|String)\s+)?[A-Za-z_]\w*\s*[+*/-]?=(?!=)/.test(last)) add(n, 'idle-line', `Nothing after "${last}" uses it, so it changes nothing and could stand anywhere.`)
  })
  pages.forEach((page, n) => {
    if (page.kind !== 'put-in-order' || page.before?.length) return
    // `print(points)` and `print("points")`: one is there to mislead, and it has no place of its own.
    const shows = ((page.input as { items?: { label?: string }[] }).items ?? []).map(({ label = '' }) => (SHOWS.test(label) ? label.replace(/^.*?\(\s*f?(?=["'\w])/, '').replace(/[^\p{L}\p{N}+*/%-]/gu, '') : ''))
    if (shows.some((line, i) => line && shows[i + 1] && (line.includes(shows[i + 1]!) || shows[i + 1]!.includes(line)))) add(n, 'which-first', 'Two lines show nearly the same, one after the other, and nothing says which comes first.')
  })
  pages.forEach((page, n) => {
    if (page.kind !== 'put-in-order') return
    const { prompt = '', items = [] } = page.input as { prompt?: string; items?: { label?: string }[] }
    const lines = items.map(({ label = '' }) => label.replace(/^`+|`+$/g, '').trim())
    const told = [prompt, ...(page.before ?? []).map(part => ('text' in part ? part.text : JSON.stringify(part)))].join('\n').toLowerCase()
    // Two lines that do the same with other words: only the page can say whose turn is first.
    const words = lines.map(line => FIXED.exec(line)?.groups).map(found => found && { does: found.does ?? found.name, what: (found.shows ?? found.holds ?? '').toLowerCase() })
    const loose = SAYS_ORDER.test(prompt) ? -1 : words.findIndex((one, i) => one && words[i + 1]?.does === one.does && !told.includes(one.what) && !told.includes(words[i + 1]!.what))
    if (loose >= 0) add(n, 'which-first', `"${lines[loose]}" and "${lines[loose + 1]}" could stand either way round, and nothing on the page says what comes first.`)
    if (plan.subject === 'maths' && STEPS.test(prompt)) add(n, 'orders-steps', 'This has them sort the steps of a method, and nobody learns a method by sorting it. Some of the steps would work in another order too.')
  })
  pages.forEach((page, n) => {
    const silent = page.kind === 'match-pairs' ? ((page.input as { pairs?: { left: string; hint?: string }[] }).pairs ?? []).filter(pair => !pair.hint) : []
    if (silent.length) add(n, 'silent-pairs', `Whoever gives ${silent.map(pair => `"${pair.left}"`).join(', ')} a wrong partner is told nothing about it.`)
  })
  if (plan.subject !== 'language') pages.forEach((page, n) => {
    if (page.kind !== 'match-pairs') return
    const rights = ((page.input as { pairs?: { right?: string }[] }).pairs ?? []).map(({ right = '' }) => right)
    const said = rights.map(right => (/^[\p{L}\s,.()'’-]+$/u.test(right) ? [...right.toLowerCase().replace(/\([^)]*\)/g, '').matchAll(/\p{L}+/gu)].map(([word]) => word) : []))
    for (const [i, one] of said.entries()) {
      const wider = said.findIndex((other, j) => j !== i && one.length && one.every(word => other.includes(word)) && !(rights[i]!.includes('(') && rights[j]!.includes('(')) && !other.some((word, at) => !one.includes(word) && TURNS.test(word) && one.includes(other.slice(at + 1).find(next => !TURNS.test(next)) ?? '')))
      if (wider >= 0) return add(n, 'pairs-overlap', `"${rights[i]}" is true wherever "${rights[wider]}" is, so it fits two of the left sides.`)
    }
  })
  const puzzles = (one: LessonDoc) => one.pages.filter(page => page.kind === 'solve-clues')
  const small = puzzles(lesson).filter(page => ((page.input as { things?: unknown[] }).things?.length ?? 4) < 4)
  // The first of a course may be small, to show how one works.
  for (const page of small.slice(course?.lessons.some(one => puzzles(one).length) ? 0 : 1)) add(pages.indexOf(page), 'few-clues', 'Three things leave almost nothing to work out.')

  const makes = MAKES[plan.subject]
  if (makes?.some(kind => offers.get(kind)) && !pages.some(page => plan.subject === 'coding' ? worksWithCode(page) : makes.includes(page.kind))) {
    add(null, 'only-picks', plan.subject === 'coding' ? 'Give the learner a program to trace, change or write.' : 'The learner never writes any words themselves.')
  }
  const shown = (page: PageDoc) => page.kind === 'plot' || !!page.before?.some(part => 'plot' in part)
  if (plan.subject === 'maths' && !pages.some(shown) && pages.some(page => LINE_EQUATION.test(JSON.stringify(page.input ?? {})))) {
    const lines = pages.map(page => LINES_MEET.exec(proseOf(saidIn(page)))?.[0]).find(Boolean)
    if (lines) add(null, 'no-graph', `This lesson says "${lines}", and no page shows the lines.`)
  }
  if (plan.subject === 'maths') pages.forEach((page, n) => {
    const wrong = linesNotDrawn(page)
    if (wrong) add(n, 'lines-not-drawn', wrong)
  })
  for (const { n, move, line } of movesNotShown(plan, course, lesson)) add(n, 'move-not-shown', `This has them ${MOVE_SAID[move]}, as in $${line}$, and no worked example before it does.`)
  if (plan.subject === 'coding') {
    const earlier = (course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages)
    const first = [...earlier, ...pages].findIndex(page => /\binput\s*\(/.test(programsOn(page)))
    const page = first - earlier.length
    const told = page >= 0 && /\binput\b/.test([codeExplanation(pages[page]!), ...(pages[page]!.before ?? []).map(part => ('text' in part ? part.text : ''))].join('\n'))
    if (page >= 0 && !told && !isReading(pages[page]!) && pages[page]!.kind !== 'read-code') add(page, 'input-unseen', 'This asks about `input()`, and no page before it shows what `input()` does. Nobody can guess that it waits, or that it gives text.')
    // Lines pushed in under a colon are said where they first come, in the page's own words: a hint is read only after a mistake.
    const blocked = [...earlier, ...pages].findIndex(page => page.kind !== 'introduction' && BLOCK.test(programsOn(page)))
    const opens = blocked - earlier.length
    const words = opens >= 0 ? [codeExplanation(pages[opens]!), ...(pages[opens]!.before ?? []).map(part => ('text' in part ? part.text : '')), String((pages[opens]!.input as { body?: unknown; prompt?: unknown }).body ?? ''), String((pages[opens]!.input as { prompt?: unknown }).prompt ?? ''), ...(((pages[opens]!.input as { notes?: { say?: unknown }[] }).notes ?? []).map(note => String(note?.say ?? '')))].join('\n').replace(/```[\s\S]*?```/g, '') : ''
    if (opens >= 0 && !PUSHED_IN.test(words)) add(opens, 'indent-unsaid', 'This is the first program with lines pushed in under a line that ends in a colon, and the page does not say why they are pushed in.')
  }
  // A course opens on its introduction, unless it is one workspace or one guided program.
  if (opening && !alone && !guided && pages[0]!.kind !== 'introduction') add(0, 'course-page', 'The course begins without its introduction, so nobody knows yet what it is about or where it goes.')
  if (plan.subject === 'coding') {
    for (const { n, fresh, alone, reads } of codeIdeas(course, lesson)) {
      const page = pages[n]!
      if (fresh.length > 1) add(n, 'two-new-in-code', `This page brings ${fresh.join(' and ')} at once.`)
      // A guided program explains itself on its own page.
      else if (fresh.length && !reads && !wordCount(codeExplanation(page))) add(n, 'asked-before-shown', `This asks about ${fresh[0]}, and no page before shows it.`)
      if (alone.length) add(n, 'alone-too-soon', `This has them write ${alone.join(' and ')} alone, and no page before had them do it with the rest of the program there.`)
    }
  }
  pages.forEach((page, n) => {
    const seen = page.kind === 'plot' || page.before?.some(part => 'figure' in part) || (page.input as { figure?: unknown })?.figure
    const told = !seen && PICTURED.exec(proseOf(saidIn(page)))
    if (told) add(n, 'nothing-to-see', `This says "${told[0]}", and there is nothing to look at on the page.`)
  })

  const met = [...plan.lessons.slice(0, at).flatMap(one => one.words), ...own?.words ?? [], ...extra].map(one => one.word)
  // What this course itself explains is new here, whatever the level.
  const taught = new Set(plan.lessons.flatMap(one => one.words.map(({ word }) => root(word))))
  const fine = [...met, ...plan.knows, plan.topic, ...saysKnown(plan.learner), ...broughtBy(plan).filter(word => !taught.has(root(word)))]
  const roots = new Set(fine.flatMap(word => [root(word), ...word.split(/[\s/(),]+/).map(root)]))
  if (plan.subject === 'coding' && plan.level === 'beginner' && !roots.has(root('function'))) {
    const shown = [...(course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages), ...pages]
    pages.forEach((page, n) => {
      if (page.kind !== 'write-code' && page.kind !== 'run-code') return
      const before = shown.slice(0, shown.length - pages.length + n)
      if (makesFunction(page) && !before.some(makesFunction) && !/\bdef\b|\bfunction\b/.test(codeExplanation(page))) add(n, 'function-unseen', 'They have to finish a function here, and no page before it has shown one.')
    })
  }
  const wordsOf = (text: string) => text.match(/\p{L}+/gu) ?? []
  const named = [...fine, ...(course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages.flatMap(boldIn))].flatMap(wordsOf)
  const unsaid = specialOf(plan.subject).filter(word => !named.some(one => sameWord(one, word)))
  pages.forEach((page, n) => {
    // The introduction says what the subject is, in the words of its case.
    if (page.kind === 'introduction') return void named.push(...wordsOf(saidIn(page)))
    named.push(...boldIn(page).flatMap(wordsOf))
    const prose = proseOf([saidIn(page), ...repliesOn(page).map(({ text }) => text)].join('\n'))
    const words = wordsOf(prose)
    const said = (word: string) => {
      const forms = new RegExp(`^${word.replace(/e$/, '').replace(/[\s-]+/g, '[\\s-]')}(?:e|es|ed|s|ing|ion|ions)?$`, 'i')
      return /[\s-]/.test(word) ? prose.match(new RegExp(forms.source.slice(1, -1).replace(/^/, '\\b') + '\\b', 'i'))?.[0] : words.find(one => forms.test(one))
    }
    const used = unsaid.find(word => !named.some(one => sameWord(one, word)) && said(word))
    if (!used) return
    add(n, 'word-unexplained', `This says "${said(used)}", and no page before says what it means.`)
    named.push(used)
  })
  const old = new Set([...plan.lessons.slice(0, at).flatMap(one => one.words.map(({ word }) => word)), ...plan.knows, ...(course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages.flatMap(boldIn))].map(root))
  pages.forEach((page, n) => {
    const fresh = [...new Map(boldIn(page).map(word => [root(word), word]))].filter(([key]) => !old.has(key))
    // "Circuit", "open circuit" and "closed circuit" are one word and its forms.
    const words = fresh.map(([, word]) => word).filter(word => !fresh.some(([, other]) => other !== word && has(word, other)))
    const learned = words.filter(word => plan.subject !== 'coding' || !IN_CODE.test(word))
    if (page.kind === 'text' && learned.length > NEW_ON_A_PAGE) add(n, 'many-new-words', `This page brings ${learned.length} new words: ${learned.map(word => `"${word}"`).join(', ')}. ${NEW_ON_A_PAGE} is the most.`)
    for (const [key] of fresh) old.add(key)
  })

  return problems
}

/** Something a test looks for that stands nowhere on the lesson page: what a web page must hold, or a fixed line a
 *  program must print, as "Welcome!" for "print a welcome message". A hint is read only after a mistake. */
function notAskedFor(page: PageDoc): string | null {
  const { prompt = '', above = '', code = '', below = '', solution = '', tests = [] } = page.input as { prompt?: string; above?: string; code?: string; below?: string; solution?: string; tests?: { text?: string; has?: Record<string, string>; style?: Record<string, string>; prints?: string }[] }
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, ' ')
  const told = plain([prompt, above, code, below, JSON.stringify(page.before ?? [])].join('\n'))
  const printed = tests.map(({ prints = '' }) => prints).join('\n')
  const lines = [...solution.matchAll(/\bprint\(\s*(["'])((?:\\.|(?!\1).)+)\1\s*\)/g)].map(([, , line]) => line!.trim()).filter(line => line.length > 1 && printed.includes(line))
  const wanted = [...tests.flatMap(({ text = '', has = {}, style = {} }) => [text, ...Object.values(has), ...Object.values(style)]), ...lines]
  return wanted.find(value => value.trim() && !told.includes(plain(value.trim()))) ?? null
}

/** Code that decides, or uses a value it was given, tried with one set of values only. */
function triesOneCase(input: unknown): boolean {
  const { language, above = '', solution = '', tests = [] } = input as { language?: string; above?: string; solution?: string; tests?: { when?: object; types?: string[]; random?: unknown[]; run?: string; prints?: string; gives?: unknown }[] }
  if (language === 'html' || tests.every(test => test.prints === undefined && test.gives === undefined)) return false
  if (tests.some(test => test.run || Object.keys(test.when ?? {}).length) || new Set(tests.map(({ types, random }) => `${types?.join('\n')}|${random?.join('\n')}`)).size > 1) return false
  const names = solution.split(/[^\w$]+/)
  // One it only writes over, as in "price = 4", comes out the same whatever it was.
  return names.includes('if') || valuesIn(above).some(name => names.includes(name) && !solution.split('\n').some(line => line.trim().startsWith(`${name} = `)))
}

/** A typed number that the page shows, with hardly another beside it. Once it can catch "the lamp uses some up"; twice is copying. */
function copiesNumber(page: PageDoc): boolean {
  if (page.kind !== 'keypad') return false
  const { prompt = '', sameAs } = page.input as { prompt?: string; sameAs?: string }
  const answer = String(sameAs ?? '').trim()
  if (!/^\d+(?:\.\d+)?$/.test(answer)) return false
  const said = [prompt, ...(page.before ?? []).map(part => ('text' in part ? part.text : JSON.stringify(part)))].join('\n').replace(/(\d),(?=\d{3})/g, '$1')
  const shown = new Set([...said.matchAll(/\d+(?:\.\d+)?/g)].map(([number]) => Number(number)))
  return shown.size <= 2 && shown.has(Number(answer))
}

/** The words a lesson really brought. One that its plan names and its pages do not is still new to the learner. */
export const wordsMet = (lesson: LessonDoc, words: readonly PlannedWord[]) =>
  words.filter(({ word }) => lesson.pages.some(page => has(JSON.stringify([page.before ?? '', page.input]), word)))

