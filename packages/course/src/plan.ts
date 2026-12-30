// The rules a course made by an AI is held to: what its plan must say, how a page that is nearly right is put right, and
// what makes a lesson worth taking. What the AI is told while it writes is the MCP's (packages/mcp/src/teach.ts).
import { z } from 'zod'
import { onlyAsks, onlyPoints, repliesIn, saidAgain } from './certain.js'
import { CODE_TASKS, worksWithCode, craftFixes, isCrowdedName, isReading, NUMBERED, sameWay } from './craft.js'
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import { EXAMPLE_LESSONS } from './example-lessons.js'
import { graphsWritten } from './figures/graph-answers.js'
import { goalSaid, poorToTry, resultGoal, slidesTo, widened } from './lesson-types/change-and-see.js'
import { mendedPuzzle, withoutClues } from './lesson-types/solve-clues.js'
import type { LessonTypes } from './lesson-types.js'
import { isLevel, LEVELS, type Level } from './level.js'
import { courseNameProblem } from './names.js'
import { moneySaid } from './money.js'
import { closedType, OPEN_TYPES } from './course-types.js'
import { shelfOf, subtypeIn, subtypeOf } from './subjects.js'
import { lookFor, pictureFor } from './pictures.js'
import { ALL_OFFERED, ALONE, PAUSED, somethingToMake, wordsFor, type Offers } from './offered.js'
import { WORK_LANGUAGES } from './languages/index.js'
import { readTeach } from './parts/workspace/teach.js'
import { RUN_LANGUAGES, valuesIn } from './parts/write-code/declaration.js'
import type { Problem } from './problems.js'
import { askedOn, askedTooLong, QUESTION, questionJoined } from './question.js'
import { inEnglish, proseOf, saidIn, TELLING, wordCount } from './said.js'

export { EXAMPLE_LESSONS }
export * from './example-pages.js'
export { subjectWords } from './names.js'
export { PICTURE_ASK } from './pictures.js'

/** What a course can be about. Each has its notes in packages/mcp/directions/subjects.md and a whole lesson in example-lessons.ts. */
export const SUBJECT_KEYS = ['code', 'language', 'maths', 'science', 'history', 'writing', 'other'] as const
export type Teaching = (typeof SUBJECT_KEYS)[number]
const SUBJECT_NAMES: Record<Teaching, string> = {
  code: 'Computing', language: 'Languages', maths: 'Math', science: 'Science', history: 'History', writing: 'English', other: 'Other',
}

/** The most lessons in one plan. A bigger subject is made a part at a time, so each part is good. */
export const PLAN_LESSONS = 8
export const LESSON_PAGES = { least: 3, most: 12 } as const
/** The first lesson of a new course: a worked example and a first try. */
export const OPENING_PAGES = { least: 2, most: 6 } as const
const WORDS_A_LESSON = 5
const LESSON_WORDS = 750
/** The most words on a page that asks, choices included. */
const ASKING_WORDS = 90

export const PlannedWord = z.object({ word: z.string().trim().min(1).max(60), means: z.string().trim().min(1).max(240) })
export type PlannedWord = z.infer<typeof PlannedWord>
/** What a lesson is for. The page kinds are what it is built from (plan/authoring/DESIGN.md, section 2). */
export const LESSON_TYPES = ['understand', 'explore', 'practise', 'apply', 'master'] as const
export type LessonType = (typeof LESSON_TYPES)[number]
export const PlannedLesson = z.object({
  type: z.enum(LESSON_TYPES).optional().describe('What the lesson is for: understand, explore, practise, apply or master.'),
  name: z.string().trim().min(1).max(80),
  can: z.string().trim().min(1).max(200).describe('What they can do after it.'),
  outcome: z.int().min(1).max(12).optional().describe('The number of the outcome it serves, from "outcomes", counted from 1.'),
  asks: z.string().trim().max(200).optional().describe('Question the learner needs answered.'),
  teach: z.string().trim().min(1).max(600).describe('The worked example or case, with its real numbers, and why the result follows.'),
  by: z.string().trim().max(300).optional().describe('Page kinds first, then what they do.'),
  harder: z.string().trim().max(200).optional().describe('What this lesson adds, and how much help is left.'),
  words: z.array(PlannedWord).max(12).default([]).describe('New words, with meanings.'),
  trap: z.string().trim().max(240).optional().describe('The likely wrong answer and the reasoning that gives it.'),
  source: z.string().trim().max(300).optional().describe('Source used.'),
  /** The chapter it was written in, by id. A plan from before chapters has none. */
  chapter: z.string().max(64).optional(),
})
export const PlanInput = z.object({
  subject: z.enum(SUBJECT_KEYS).describe(`Its type. A new one: only ${SUBJECT_KEYS.filter(key => Object.hasOwn(OPEN_TYPES, SUBJECT_NAMES[key])).join(' and ')} for now.`),
  topic: z.string().trim().min(1).transform(topic => topic.slice(0, 120)).describe('Specific topic, in a few words.'),
  subtype: z.string().max(40).optional().describe('Only when one truly fits, like Algebra or Python.'),
  level: z.enum(LEVELS).optional().describe('Use the learner’s starting point.'),
  learner: z.string().trim().min(1).max(300).describe('Who it is for and what they know.'),
  request: z.enum(['ready', 'open', 'school']).optional().describe('ready if enough is known or already asked, open if the goal is unclear, school if the task is missing.'),
  key: z.string().max(40).optional().describe('From the first answer.'),
  name: z.string().trim().min(1).max(80).optional(),
  picture: z.array(z.string().trim().min(1).max(60)).max(8).optional(),
  goal: z.string().trim().min(20).max(280).optional().describe('Final independent task.'),
  knows: z.array(z.string().max(60)).max(40).optional().describe('Words they know already.'),
  outcomes: z.array(z.string().trim().min(1).max(160)).max(12).optional().describe('Everything the person asked the course to cover, in their words, one each.'),
  lessons: z.array(PlannedLesson).optional(),
  unit: z.string().trim().min(1).max(120).optional().describe('Requested nextUnit.'),
  units: z.array(z.string().trim().min(1).max(120)).max(60).optional().describe('Required units after this one.'),
  later: z.array(z.string().max(80)).max(12).optional().describe('Optional extensions.'),
})
export type PlanInput = z.infer<typeof PlanInput>

export interface Plan {
  subject: Teaching
  topic: string
  subtype?: string
  /** A plan from before levels has none. */
  level?: Level
  learner: string
  name: string
  picture?: string[]
  goal: string
  knows: string[]
  /** What the person asked the course to cover. A plan from before outcomes has none. */
  outcomes?: string[]
  unit?: string
  units?: string[]
  later: string[]
  lessons: (z.infer<typeof PlannedLesson> & { id: string })[]
  /** Refused lessons, by id, so that mending one takes only its changed pages. */
  drafts?: Record<string, { pages: Record<string, unknown>[]; words: PlannedWord[]; /** The pages its refusal named. */ refused?: number[]; problems?: Problem[]; /** What came with its pages, to send again with the mended ones. */ sent?: { chapter: number; name: string } }>
  /** What Syntax noticed but does not refuse, by lesson id, for the look over the course at the end. */
  notes?: Record<string, Problem[]>
  /** The bigger ideas of a course made from a blueprint, in order (blueprint.ts). A plan from before has none. */
  chapters?: PlanChapter[]
  /** What each written lesson taught, and what it showed for later, by lesson id. */
  taught?: Record<string, Taught>
}
export interface PlanChapter { id: string; name: string; can: string; about?: string; outcomes?: number[]; done?: boolean }
export interface Taught { chapter: string; type?: LessonType; ideas: string[]; later: string[]; /** Earlier ideas it used again. */ uses?: string[] }

/** Whether a word that a later lesson explains may not be used before it. An everyday word ("battery", "double", "text")
 *  is fair at any time, so only the ones on the subject's own list wait, and names made of capitals, like DNS. */
const waitsItsTurn = (subject: Teaching, word: string) => subject !== 'language' && (CAPITALS.test(word) || specialOf(subject).includes(word.toLowerCase()))
const CAPITALS = /^[A-Z][A-Z0-9]{1,5}$/

/** How a topic is taught. Clue puzzles have a way of their own under any subject: letters, terms and sums are no use there. */
export type Way = Teaching | 'puzzles'
const CLUE_PUZZLES = /\b(?:(?:logic|clue|deduction|ordering) (?:puzzles?|grids?|problems?)|riddles?|clues|deduction)\b/i
const PROVED = /gates?|circuits?|formal|symbolic|proposition|predicate|boolean|truth|proofs?|program|fallac|argument/i
export const wayOf = (subject: Teaching, topic: string): Way =>
  ((subject === 'maths' || subject === 'other') && (CLUE_PUZZLES.test(topic) || (/\blogic(?:al)?\b/i.test(topic) && !PROVED.test(topic))) ? 'puzzles' : subject)

/** Why a new course cannot be planned, or null. Clue puzzles are a type of their own, and not open yet. */
export const closedPlan = ({ subject, topic }: Pick<PlanInput, 'subject' | 'topic'>) =>
  closedType(wayOf(subject, topic) === 'puzzles' ? 'Puzzles' : SUBJECT_NAMES[subject], topic)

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

/** The pages a lesson of each subject can turn on, for its plan. */
export const LEARNED_BY: Record<Way, readonly (readonly [kind: string, does?: string])[]> = {
  code: [['workspace', 'write a real program, a whole lesson in one page'], ['read-code', 'press each line of a program and see what it does'], ['logic-gates', 'finish a circuit of gates, then watch the signal run'], ['drive-rover', 'finish a program, then watch a rover drive just as it says'], ['run-code', 'complete a Python expression and run it'], ['write-code', 'edit and test a short program'], ['keypad', 'what does it print'], ['fill-gaps', 'finish the line'], ['put-in-order', 'build the program'], ['choose-one', 'what does the screen show']],
  language: [['fill-gaps', 'say it'], ['match-pairs', 'tell them apart'], ['put-in-order', 'build the talk'], ['choose-one', 'what does it mean here']],
  maths: [['keypad', 'calculate a number or expression'], ['plot', 'move a line or a point'], ['build-from-tiles'], ['choose-one', 'choose a model or spot an error']],
  puzzles: [['solve-clues', 'work out an order or a match'], ['choose-many', 'every place that is still open'], ['keypad', 'how many are left'], ['choose-one', 'what is sure']],
  science: [['passage', 'interpret evidence in a source'], ['keypad', 'calculate a measurement'], ['put-in-order', 'trace a process'], ['match-pairs', 'connect evidence to a cause'], ['fill-gaps', 'complete a relationship'], ['choose-one', 'predict an observation']],
  history: [['put-in-order', 'what led to what'], ['solve-clues', 'work it out from evidence'], ['choose-one', 'decide as they had to'], ['fill-gaps']],
  writing: [['passage', 'read a source closely'], ['fill-gaps', 'finish the sentence'], ['put-in-order', 'build the paragraph'], ['match-pairs'], ['choose-one', 'which one works']],
  other: [['change-and-see', 'set things up and watch what happens; Syntax works it out from your formula'], ['solve-clues', 'work out an order or a match'], ['put-in-order'], ['keypad'], ['match-pairs'], ['choose-one', 'what to do now']],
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
export function runsHere(kind: string, way: Way, topic: string, language?: string) {
  const supports = (names: readonly string[]) => way === 'code' && (language ? names.includes(language) : names.length > 0)
  if (kind === 'workspace') return supports(workIn(topic))
  if (kind === 'write-code') return supports(writeIn(topic))
  if (kind === 'run-code' || kind === 'drive-rover') return way === 'code' && languages.python.test(topic)
  return true
}

function languageProblem(at: string, plan: CourseTopic, kind: string, offers: Offers, language?: string): Problem | undefined {
  const topic = codeTopic(plan)
  if (plan.subject !== 'code' || !topic || runsHere(kind, 'code', topic, language)) return
  const valid = ['read-code', 'write-code', 'workspace'].filter(name => offers.get(name) && runsHere(name, 'code', topic))
  return {
    at, code: 'wrong-language',
    message: `"${topic}" cannot use ${kind}${language ? ` in ${language}` : ''}.`,
    fix: `Choose ${valid.join(' or ')} for this topic. Match the program to the language being taught.`,
  }
}
/** The lesson types a plan says a lesson is learned by: "plot or change-and-see: ..." names two, and either will do. */
export const namedBy = (lesson: { by?: string } | undefined) =>
  [...(lesson?.by ?? '').split(':')[0]!.matchAll(/[a-z]+(?:-[a-z]+)*/g)].map(([kind]) => kind).filter(kind => (ALL_OFFERED.get(kind) || PAUSED.some(name => name === kind)) && kind !== 'text')
const learnedBy = (lesson: { by?: string } | undefined, offers: Offers) => namedBy(lesson).filter(kind => offers.get(kind))

/** Its one page is the whole lesson. */
export const standsAlone = (lesson: { by?: string } | undefined, offers: Offers) => learnedBy(lesson, offers).some(kind => ALONE.includes(kind))

export const slug = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '')

const EMPTY_NAME = /^(?:(?:course )?(?:introduction|intro|overview|conclusion|summary|recap|review|basics|getting started|welcome|wrap[- ]?up)(?: (?:to|of)\b.*)?|why learn .*|about (?:this|the) course)$/i
const CANNOT_WATCH = /^(?:understand|know|learn|be (?:aware|familiar)|appreciate|get to know|explore|discover|study|see what)\b/i

export const planFixes = {
  'plan-too-long': `Keep the first ${PLAN_LESSONS} at most, and put the rest in "units" in teaching order. Keep the goal of the whole course.`,
  'plan-empty': 'Send "name", "goal" and "lessons", as the first answer showed.',
  'plan-name': '2 to 5 words, at most 32 letters, no colon: the subject by its own word, and what they will do or make with it, "Discounts and Percentages".',
  'plan-picture': 'Send five others that people link with this subject and that a shop would sell or a book would print: a whole object or a sign, in one or two plain words, "gold anchor", "red kettle".',
  'plan-empty-lesson': 'Leave it out, or name it after what the learner does in it. The first lesson already teaches something.',
  'plan-cannot-watch': 'Start with something you could watch them do: predict, build, find, solve, order, say, explain, choose.',
  'plan-crowded': `Split it. A lesson explains one thing and at most ${WORDS_A_LESSON} new words.`,
  'plan-no-trap': 'Send "trap": what people usually get wrong here, and the answer it gives them.',
  'plan-no-question': 'Send "asks", or begin "teach" with it: what a learner wonders after the first tries, as a question, and "teach" is its answer. For a lesson on ice: "Why does ice float when a stone sinks?"',
  'plan-no-page': 'Send "by": the lesson type they find it out on, and what they do there.',
  'plan-no-climb': 'Send "harder" on every lesson: what this one adds, and how much help is left.',
  'plan-other-page': 'Start "by" with one of these, and what they do there: {asks}.',
  'plan-crowded-name': 'Say what it teaches, one thing: "Counting With range". If it holds several subjects, make each its own lesson.',
  'plan-same-name': 'Give each lesson a name of its own.',
} as const
type PlanCode = keyof typeof planFixes

/** The question a lesson answers, and its answer. An MCP from before has no field for the question, so it may open the answer. */
function questionOf({ asks = '', teach }: { asks?: string; teach: string }): { asks: string; teach: string } | null {
  if (/[?？؟]["'”’»)*_`]*$/.test(asks)) return { asks, teach }
  const [, opens, rest] = /^((?:[^.!。！]|[.!](?=\S))*?[?？؟]["'”’»)*_`]*)\s*(\S[\s\S]*)$/.exec(teach) ?? []
  return opens && rest ? { asks: opens, teach: rest } : null
}

const has = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?(?![\\p{L}\\p{N}])`, 'iu').test(text)

/** The plan ready to keep, or everything wrong with it. `taken`: ids of lessons the course already has. */
export function checkPlan(input: PlanInput, taken: readonly { id: string; name: string }[] = [], known: readonly string[] = [], offers: Offers = ALL_OFFERED): { ok: true; plan: Plan } | { ok: false; problems: Problem[] } {
  const problems: Problem[] = []
  const add = (at: string, code: PlanCode, message: string) => void problems.push({ at, code, message, fix: wordsFor(planFixes[code], offers) })
  const lessons = input.lessons ?? []
  if (!input.name || !input.goal || !lessons.length) add('lessons', 'plan-empty', 'This plan has no name, goal or lessons.')
  if (lessons.length > PLAN_LESSONS) add('lessons', 'plan-too-long', `This plan has ${lessons.length} lessons.`)

  const poorName = input.name && !taken.length && courseNameProblem(input.name, input.topic)
  if (poorName) add('name', 'plan-name', poorName)
  if (input.picture?.length && !pictureFor(input.picture, input.topic)) add('picture', 'plan-picture', `Syntax has none of these: ${input.picture.join(', ')}.`)

  const ids = new Set(taken.map(lesson => lesson.id))
  const names = new Set(taken.map(lesson => lesson.name.toLowerCase()))
  // Words of the everyday kind are taught in a language course, so only the special ones of other subjects wait their turn.
  const waits = input.subject !== 'language'
  const planned = lessons.map((sent, n) => {
    const question = questionOf(sent)
    const lesson = { ...sent, ...question, name: sent.name.replace(NUMBERED, '') }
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
    // An MCP from before cannot send it, and then no lesson has one.
    if (!lesson.harder && lessons.some(one => one.harder)) add(`${at}.harder`, 'plan-no-climb', `"${lesson.name}" does not say what is harder than the lesson before.`)
    const others = namedBy(lesson)
    const available = learnedBy(lesson, offers)
    if (others.length && !available.length) add(`${at}.by`, 'plan-other-page', `New pages are not made as ${others[0]}.`)
    else if (input.subject === 'maths' && others.includes('logic-gates')) add(`${at}.by`, 'plan-other-page', 'Logic gates belong in computing.')
    const usable = available.filter(kind => !languageProblem(`${at}.by`, input, kind, offers))
    if (available.length && !usable.length) problems.push(languageProblem(`${at}.by`, input, available[0]!, offers)!)
    if (waits && lesson.words.length > WORDS_A_LESSON) add(`${at}.words`, 'plan-crowded', `"${lesson.name}" needs ${lesson.words.length} new words.`)
    let id = slug(lesson.name) || `lesson-${taken.length + n + 1}`
    for (let twin = 2; ids.has(id); twin++) id = `${slug(lesson.name).slice(0, 52)}-${twin}`
    ids.add(id)
    const by = usable.length && usable.length < others.length ? lesson.by!.replace(/^[^:]*/, usable.join(' or ')) : lesson.by
    return { ...lesson, ...(by && { by }), id }
  })
  if (problems.length) return { ok: false, problems }
  return {
    ok: true,
    plan: {
      subject: input.subject, topic: input.topic, ...(input.subtype ? { subtype: input.subtype } : {}), level: levelOf(input), learner: input.learner, name: input.name!, ...(input.picture ? { picture: input.picture } : {}), goal: input.goal!,
      ...(input.unit ? { unit: input.unit } : {}), ...(input.units?.length ? { units: input.units } : {}),
      knows: [...new Set([...known, ...input.knows ?? []])], later: input.later ?? [], lessons: planned,
    },
  }
}

/** A course's subject says its subtype when one fits, else only its type. */
function subjectOf({ subject, subtype, topic }: Plan): string {
  const type = shelfOf(SUBJECT_NAMES[subject])
  if (type === 'Other') return topic.slice(0, 40)
  return (shelfOf(subtype) === type && subtypeOf(subtype)) || subtypeIn(type, topic) || type
}
/** The course a plan starts, before its first lesson is written. */
export const courseOf = (plan: Plan, lessons: LessonDoc[]) => ({
  id: slug(plan.name) || 'course', name: plan.name, description: plan.goal, ...lookFor(plan.picture ?? [], plan.name, plan.topic),
  subject: subjectOf(plan), ...(plan.level ? { level: plan.level } : {}), lessons,
})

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
const PAGE_FIELDS = new Set(['id', 'at', 'kind', 'task', 'before', 'mark', 'drop', 'input'])
/** The part that works a line of tiles out reads × and −, and not ÷. */
const divides = (value: unknown): unknown => (typeof value === 'string' ? value.replace(/\s*÷\s*/g, ' \\div ').trim() : Array.isArray(value) ? value.map(divides) : value)
const linesRead = (input: Loose): Loose => (!('line' in input || 'tiles' in input) ? input : {
  ...input, ...('line' in input ? { line: divides(input.line) } : {}), ...('tiles' in input ? { tiles: divides(input.tiles) } : {}),
  ...(Array.isArray(input.mistakes) ? { mistakes: input.mistakes.map((one: Loose) => (one?.tiles ? { ...one, tiles: divides(one.tiles) } : one)) } : {}),
})

/** An AI may write a page flat, with its fields beside "kind" and "before" as plain text: { kind, before: 'A till.',
 *  prompt }. It is less to write on every page, and nothing can land on the wrong side of "input". */
export function laidOut(sent: unknown): unknown {
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) return sent
  const { input, before, ...page } = Object.fromEntries(Object.entries(sent).filter(([name]) => PAGE_FIELDS.has(name))) as Loose
  const flat = Object.entries(sent).filter(([name]) => !PAGE_FIELDS.has(name))
  const shown = (part: Loose | string) => (typeof part === 'string' ? { text: part } : part && typeof part.type === 'string' ? { figure: part } : part)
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

/** Also names every page, so that one can be mended alone. */
export function tidyPages(sent: unknown, topic = ''): unknown {
  if (!Array.isArray(sent)) return sent
  const pages: any[] = sent.map(moneySaid).map(page => {
    // A keypad's own "before" is the label in front of the box, "C =", and stays where it is.
    if (!page?.input || typeof page.input !== 'object' || !('before' in page.input) || (page.kind === 'keypad' && typeof page.input.before === 'string' && page.input.before.length <= 24)) return laidOut(page)
    const { before, ...input } = page.input
    return laidOut({ ...page, before: page.before ?? before, input })
  })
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
    if (tidy.input && typeof tidy.input === 'object') tidy.input = filledIn(tidy.kind, tidy.input)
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
  return changed.length ? `Syntax made one answer right in each puzzle. ${changed.join('. ')}. Only if another page says otherwise, mend it with edit_course.` : undefined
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
  const changes = sent.map(laidOut).map(page => {
    if (!page || typeof page !== 'object') return { page }
    const { at, ...rest } = page as Record<string, any>
    const n = at === undefined ? draft?.pages.findIndex(one => one.id === rest.id) ?? -1 : Number(at)
    return { page: rest as Record<string, any>, n, said: at !== undefined }
  })
  const whole = { pages: changes.map(({ page }) => page), mended: false }
  // A page that says "at" is a change to that page of the draft, whatever else is sent. Without one, as many pages as the
  // draft had are the whole lesson again.
  const anyAt = changes.some(({ said }) => said)
  if (!draft && anyAt) return { fix: 'There is no refused lesson of that name to mend. Send the name it had, or the whole lesson without "at".' }
  if (!draft || (!anyAt && sent.length >= draft.pages.length)) return whole
  if (anyAt && !changes.every(({ said }) => said)) return { fix: `Give every page "at", its number from 0 to ${draft.pages.length - 1}, or send the whole lesson with none.` }
  const refused = draft.refused ?? []
  // Just the refused pages again, in their order and of their lesson types, with no number or with it in the wrong place.
  const again = [...refused].sort((a, b) => a - b)
  if (again.length === changes.length && changes.every(({ n, page, said }, i) => !said && n === -1 && (page as Loose | null)?.kind === draft.pages[again[i]!]?.kind)) changes.forEach((change, i) => { change.n = again[i]! })
  if (!changes.every(({ n = -1 }) => n >= 0 && n in draft.pages)) {
    if (!changes.some(({ said }) => said) && sent.length * 2 > draft.pages.length) return whole
    return { fix: `Say which page each of these is, with "at", a number from 0 to ${draft.pages.length - 1}. Or send the whole lesson without it.` }
  }
  const byNumber = new Map(changes.map(({ n, page }) => [n, page as Record<string, any>]))
  const pages = draft.pages.flatMap((page, n) => {
    const change = byNumber.get(n)
    if (!change) return [page]
    if (change.drop) return []
    // New choices that say themselves which is right leave nothing of the old answer.
    const { answer: _, answers: __, ...rest } = page.input as Loose
    const kept = Array.isArray(change.input?.choices) && change.input.choices.some((one: Loose) => one?.right) ? rest : page.input as object
    const { before, ...same } = { ...page, ...change } as Loose
    // Told to send only what changes, an AI that asks in another way sends the new question and not the scene again.
    if (change.kind && change.kind !== page.kind) return [{ ...change, ...(change.before === undefined && page.before ? { before: page.before } : {}) }]
    return [{ ...same, ...(before ? { before } : {}), input: Object.fromEntries(Object.entries({ ...kept, ...change.input }).filter(([, value]) => value !== null)) }]
  })
  return { pages, mended: true }
}

/** The pages that problems name, by number. */
export const pagesNamed = (problems: readonly { at: string }[]) => [...new Set(problems.flatMap(({ at }) => /^pages\[(\d+)\]/.exec(at)?.[1] ?? []))].map(Number)

/** What to send after a refusal. A weak AI counts pages from 1, so the number is given as it must be sent. */
export function howToMend(problems: readonly { at: string }[]): string {
  const numbers = pagesNamed(problems)
  const which = numbers.length ? `, each with its number: ${numbers.map(n => `"at": ${n}`).join(', ')}` : ', each with "at": its number, counted from 0'
  return `Your other pages are kept. Call write_lesson again with only the pages that change${which} (the first page is 0), and in each only the fields that change. null takes a field out, "drop": true a page. ${problems.some(({ at }) => at === 'pages') ? 'Send the whole lesson only to add pages.' : 'Do not send the other pages again.'}`
}

export const lessonFixes = {
  'lesson-short': `Show a worked example and let them try it. A write-code exercise with an explanation in "teach" can stand alone. Otherwise the first lesson needs at least ${OPENING_PAGES.least} pages, later lessons at least ${LESSON_PAGES.least}.`,
  'ends-telling': 'End on a question: a new case where the usual mistake gives a tempting answer. The last thing said goes in its "why".',
  'telling-long': 'Keep the worked step and the reason it works. Move the next idea to its own exercise.',
  'code-answer-shown': 'Use a different worked example. Leave the change requested in the prompt for the learner to make.',
  'workspace-not-alone': 'Send the workspace as the only page of its lesson, with the explaining in its "teach". What the other pages do goes in a lesson before it.',
  'not-explained': 'Show one worked step and explain why it works. Put it before a question that needs an unfamiliar method, or after a prediction the learner can already make.',
  'many-new-words': 'Keep the word this page is about. Take the others out of it, and give each to the page where it is first used, with its meaning in a short sentence before the question.',
  'tells-more': 'Leave a text page out, or make it a page to do. A lesson needs at least as many pages to do as pages to read.',
  'lesson-long': 'Cut what the next lesson does not need, or write a second lesson for the rest.',
  'word-unexplained': 'Say it in everyday words, or explain it on this page and send it in "words" with its meaning.',
  'word-asked-first': 'Ask it without that word, and name it on the text page after. Or say what it means in a short sentence before the question.',
  'only-picks': craftFixes['only-picks'],
  'mostly-picks': 'Send this page whole as another lesson type, on which the learner makes the answer: {makes}.',
  'not-learned-by': 'Include the planned task. Give the learner the explanation they need to attempt it.',
  'maths-aside': 'Choose another lesson type for this task: {asks}.',
  'asks-meanings': 'Put a case on the left and what comes of it on the right: "The wire is cut" and "The bulb goes out". The text page has said what the words mean.',
  'nothing-to-find': 'Add a second control, or make this one a number with a range, so there is something to work out.',
  'goal-unsaid': 'Ask for what the goal tests, with its number: "Make the bill exactly £60."',
  'not-drawn': 'Every control is a switch, every result is a lamp, and each switch stands in one place: "key and wire" in a row, "key or wire" side by side. So no "not" in a formula, and no switch in two lamps unless the lamps share that part of the loop. What must stay off goes in the goal: "bulb and not key". For amounts, take "circuit" out.',
  'copies-number': 'Keep one such page. Make this one a number to work out: ask for the total, for what is left, or for what it is after something changes.',
  'not-asked-for': 'Put the exact words or value in the prompt, in backticks. Or take them out of the test.',
  'one-case': 'Put the values in "above", one line each, such as let age = 8, or age = 8 in Python. Give one test for each case: {"prints": "Child"} and {"when": {"age": 30}, "prints": "Adult"}. A Python program that asks gets a test for each thing typed: {"types": ["Paris"], "prints": "Yes!"}.',
  'yes-or-no': 'Give the formula of something real that changes: a price, a current, a time. A lamp that is on or off is a test by itself: key and wire. For clues, an order or a match use solve-clues.',
  'told-not-held': 'Take that control out and write its number in the formula. Or leave its number out of the question, so the learner finds it.',
  'idle-line': 'Take that line out: every line has to matter, and only one order may be right.',
  'question-long': `Say it in one to three short sentences, about ${QUESTION.aim} words together: one fact in each, and the question last. "A toaster heats only with its plug in and its lever down. The plug is in and the lever is up. Does it heat?" What a picture shows, the words leave out.`,
  'question-not-last': 'Put that fact in a short sentence before the question, and end on what is asked.',
  'which-first': 'Show in "before" exactly what the screen shows, line by line. Or take out the line nobody asked for; for two lines use fill-gaps.',
  'orders-steps': 'Have them do it instead: give a case and ask for the answer of one step (keypad, fill-gaps), or for the whole thing. put-in-order is for what makes the next thing happen.',
  'pairs-overlap': 'Make each right side true of its own left side only, or change one of the cases.',
  'silent-pairs': 'Give each of these pairs a "hint", as in {"left": "Up 2, along 4", "right": "1/2", "hint": "It climbs less than it goes along."}. It says what to see in the left side, whichever wrong partner that got, and never names the right one.',
  'few-clues': 'Use 4 things or more, and clues that settle nothing alone: "is not next to", "is 2nd or 3rd".',
  'asking-long': 'Cut the scene to what the question needs, the question to ten words and each choice to a few.',
  'only-asks': 'Say first what they did, then ask or point: "You counted the 5 too. Is 5 less than 5?"',
  'same-reason': 'Say why this answer is right, with what stands on this page.',
  'clues-in-english': 'Syntax reads and writes clues in English only. Send this page whole as another lesson type: {asks}.',
  'one-mould': craftFixes['one-mould'],
  'nothing-to-see': 'Say in words what it would show. The only figures a page can hold are code and bars.',
} as const
type LessonCode = keyof typeof lessonFixes

/** Words a subject's writers use without noticing. Only ones that mean little else, so an ordinary sentence never trips. */
const SPECIAL: Partial<Record<Teaching, string>> = {
  code: `algorithm, API, argument, array, assignment operator, asynchronous, boolean, bytecode, callback, class, compile, compiler, compiled, concatenate, concatenation, conditional, constructor, data type, debug, declaration, declare, dependency, encapsulation, exception, execute, expression, float, floating-point, framework, function, garbage collection, generic, IDE, immutable, increment, index, inheritance, initialize, initialise, instance, instantiate, integer, interface, iterate, iteration, JDK, JRE, JVM, keyword, literal, loop, method, modifier, mutable, namespace, nested, null, object-oriented, operator, overload, override, package, parameter, parse, pointer, polymorphism, primitive, recursion, reference type, repository, runtime, scope, script, SDK, statement, static, string, terminal, tuple, variable, whitespace`,
  maths: `asymptote, coefficient, constant term, denominator, derivative, discriminant, domain, factorise, factorize, hypotenuse, integral, integer, inverse, irrational, linear, logarithm, numerator, parabola, perpendicular, polynomial, quadratic, quotient, radian, radical, range, reciprocal, scalar, standard deviation, theorem, trinomial, vector, vertex, vertices, y-intercept, x-intercept`,
  science: `activation energy, aerobic, anaerobic, ATP, NADPH, NADP, catalyst, chlorophyll, chloroplast, covalent, diffusion, electronegativity, enzyme, equilibrium, glucose, homeostasis, inertia, ion, ionic, isotope, meiosis, mitochondria, mitosis, molecule, momentum, organelle, osmosis, oxidation, photolysis, photon, polymer, reactant, reagent, stomata, stroma, substrate, thylakoid, transpiration, turgor, valence, vector, voltage, xylem, phloem`,
  history: `annex, annexed, annexation, armistice, autocracy, blockade, bourgeoisie, coalition, colonialism, communism, conscription, coup, diplomacy, embargo, fascism, hegemony, ideology, imperialism, inflation, mandate, militarism, mobilise, mobilize, mobilisation, mobilization, nationalism, nationalist, neutrality, proletariat, propaganda, protectorate, ratify, reparations, secession, socialism, sovereignty, successor state, suffrage, tariff, ultimatum`,
  language: `accusative, adjective, adverb, article, clause, conjugate, conjugation, conjunction, dative, declension, gerund, imperative, imperfect, infinitive, intransitive, noun, participle, plural, possessive, predicate, preposition, preterite, pronoun, reflexive, singular, subjunctive, tense, transitive`,
}
const specialOf = (subject: Teaching) => (SPECIAL[subject] ?? '').split(',').map(word => word.trim()).filter(Boolean)
/** Special words that a level brings along, so that nobody at university is told what a denominator is. */
const BROUGHT: Partial<Record<Teaching, string>> = {
  code: 'argument, array, boolean, class, debug, declare, float, function, increment, index, integer, loop, method, parameter, print, script, statement, string, terminal, variable, whitespace',
  maths: 'coefficient, denominator, domain, factorise, factorize, hypotenuse, integer, linear, numerator, perpendicular, quadratic, quotient, range, reciprocal, x-intercept, y-intercept',
  science: 'chlorophyll, glucose, molecule, voltage', history: 'inflation, propaganda', language: 'adjective, adverb, noun, plural, singular, tense, preposition',
}
/** Code is new to most people at any school, so only the words of somebody who writes it already count there. */
function broughtBy({ level, subject }: Pick<Plan, 'level' | 'subject'>): string[] {
  if (level === 'professional' || level === 'advanced' || (level === 'university' && subject !== 'code')) return specialOf(subject)
  const some = subject === 'code' ? level === 'intermediate' : level === 'high-school' || level === 'intermediate' || level === 'university'
  return some && subject in BROUGHT ? BROUGHT[subject]!.split(', ') : []
}
/** The words a page sets in bold, as it does with a new one. A number, a sign, a whole sentence and the unit of what is
 *  explained are not words to learn one by one. */
const boldIn = (page: PageDoc) => [...saidIn(page).matchAll(/\*\*([^*\n]+)\*\*/g)]
  .map(([, said]) => said!.replace(/\s*\([^)]*\)/g, '').replace(/^[\s"'“‘]+|[\s"'”’.,:;?!]+$/g, ''))
  .filter(said => /\p{L}{2}/u.test(said) && !/[\d→=]/.test(said) && said.split(/\s+/).length < 5 && !UNIT.test(said))
const UNIT = /^(?:amp(?:ere)?s?|volts?|ohms?|watts?|joules?|newtons?|pascals?|hertz|kelvins?|coulombs?|moles?|met(?:re|er)s?|grams?|lit(?:re|er)s?|seconds?)$/i
const NEW_ON_A_PAGE = 2
/** Forms of one word: "compile" was explained, so "compiled" and "compiler" are fair. */
const root = (word: string) => word.toLowerCase().replace(/(?:isation|ization|ations?|ations|ism|ist|ised|ized|ise|ize|ing|ed|er|es|s|e|y|ion)$/, '')

/** The words beside a word, so that it is found among the question, the scene and the choices. */
function around(said: string, word: string): string {
  const line = said.split('\n').find(one => has(one, word)) ?? word
  const at = line.toLowerCase().indexOf(word.toLowerCase())
  return `"${line.slice(Math.max(0, at - 25), at + word.length + 25).trim()}"`
}

/** The pages where a learner writes some of it. Subjects not named here have other ways to be done by hand. */
const MAKES: Partial<Record<Teaching, readonly string[]>> = { code: CODE_TASKS, language: ['fill-gaps'] }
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
  if (page.kind !== 'write-code') return ''
  const teach = (page.input as { teach?: unknown })?.teach
  return typeof teach === 'string' ? teach.trim() : ''
}

function showsSolution(page: PageDoc, teach: string) {
  const { code, solution } = page.input as { code?: unknown; solution?: unknown }
  if (typeof solution !== 'string' || !solution.trim()) return false
  const answer = solution.trim()
  if (typeof code === 'string' && code.trim() === answer) return true
  return teach.includes('`' + answer + '`') || readTeach(teach).some(block => block.type === 'code' && block.code.trim() === answer)
}

const explains = (page: PageDoc, word = '') => isReading(page) || page.kind === 'read-code' || ALONE.includes(page.kind) || !!codeExplanation(page) || !!page.before?.some(part => 'text' in part) || askedOn(page).lead.some(said => has(said, word))

/** Replies of one lesson that only ask, and that only ask or point, from which they are sent back. */
const ONLY_ASKING = 2
const ONLY_POINTING = 3
/** The language the course is written in. One that teaches Spanish to somebody who speaks English is in English. */
export const planInEnglish = (plan: Pick<Plan, 'goal' | 'lessons'>) => inEnglish([plan.goal, ...plan.lessons.map(({ can }) => can)].join('\n'))

/** What Syntax sees in a new lesson that only the plan can show: words nobody explained, and lessons that all go the same way. */
export function lessonProblems(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc, extra: readonly PlannedWord[] = [], offers: Offers = ALL_OFFERED): Problem[] {
  const problems: Problem[] = []
  const add = (page: number | null, code: LessonCode, message: string) => void problems.push({ at: page === null ? 'pages' : `pages[${page}]`, code, message, fix: wordsFor(lessonFixes[code], offers) })
  const at = plan.lessons.findIndex(one => one.id === lesson.id)
  const own = plan.lessons[at]
  const { pages } = lesson
  const opening = at === 0 && !(course?.lessons ?? []).some(one => one.id !== lesson.id)
  const tellingMost = opening ? TELLING.opening : TELLING.most

  const alone = pages.some(page => ALONE.includes(page.kind))
  if (alone && pages.length > 1) add(null, 'workspace-not-alone', `A workspace fills the screen and is a whole lesson, and this lesson has ${pages.length} pages.`)
  const guided = pages.some(page => wordCount(codeExplanation(page)) > 0)
  if (!alone && !guided && pages.length < (opening ? OPENING_PAGES.least : LESSON_PAGES.least)) add(null, 'lesson-short', `This lesson has ${pages.length} pages.`)
  if (pages.length > (opening ? OPENING_PAGES.most : LESSON_PAGES.most)) add(null, 'lesson-long', `This lesson has ${pages.length} pages.`)
  else {
    const words = pages.reduce((sum, page) => sum + wordCount(saidIn(page)), 0)
    if (words > LESSON_WORDS) add(null, 'lesson-long', `This lesson is ${words} words to read, and ${LESSON_WORDS} is the most.`)
  }

  if (pages.length > 1 && isReading(pages.at(-1)!)) add(pages.length - 1, 'ends-telling', 'The lesson ends by telling, so nobody knows whether the learner can do it.')
  const same = sameWay(course?.lessons ?? [], lesson)
  if (same) add(null, 'one-mould', same)
  const telling = pages.filter(page => page.kind === 'text').map(page => ({ page, words: wordCount(saidIn(page)) }))
  if (!alone && !guided && !pages.some(page => isReading(page) || page.kind === 'read-code')) {
    const wonders = plan.lessons.find(one => one.id === lesson.id)?.asks
    add(null, 'not-explained', wonders ? `No page of this lesson answers what they wonder: "${wonders}"` : 'No page of this lesson explains anything.')
  }
  for (const { page, words } of telling) if (words > tellingMost) add(pages.indexOf(page), 'telling-long', `This page tells ${words} words, and ${tellingMost} is the most.`)
  if (!opening && pages.length >= LESSON_PAGES.least && telling.length > 1 && telling.length >= pages.length - telling.length) add(pages.indexOf(telling.at(-1)!.page), 'tells-more', `${telling.length} of the ${pages.length} pages are only for reading.`)
  pages.forEach((page, n) => {
    const language = (page.input as { language?: string }).language
    const mismatch = languageProblem(`pages[${n}]`, plan, page.kind, offers, language)
    if (mismatch) problems.push(mismatch)
    const teach = codeExplanation(page)
    const explanation = wordCount(teach)
    if (teach && showsSolution(page, teach)) add(n, 'code-answer-shown', 'The complete solution is already visible in the explanation or starter code.')
    if (explanation > tellingMost) add(n, 'telling-long', `The explanation has ${explanation} words. Use at most ${tellingMost} in "teach".`)
    const asks = isReading(page) || page.kind === 'read-code' || ALONE.includes(page.kind) ? 0 : wordCount(saidIn(page)) - explanation
    const asked = askedOn(page)
    if (page.kind !== 'text' && page.kind !== 'read-code' && page.kind !== 'solve-clues' && !ALONE.includes(page.kind)) {
      if (askedTooLong(asked)) add(n, 'question-long', `This question is ${asked.sentences} sentences and ${asked.words} words to read, and ${QUESTION.sentences} sentences and about ${QUESTION.aim} words are the most.`)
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

  // One that was sent and could not be put right may be given up, so nobody is held at a page they cannot make.
  const by = learnedBy(own, offers).filter(kind => !languageProblem('by', plan, kind, offers))
  const used = (kind: string) => pages.some(page => page.kind === kind) || plan.drafts?.[lesson.id]?.pages.some(page => page.kind === kind)
  if (!opening && by.length && !by.some(used)) add(null, 'not-learned-by', `The plan says this is learned by "${own!.by}", and no page is ${by.join(' or ')}.`)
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
    const remark = lines.find(line => /^(?:#\s|\/\/)/.test(line))
    if (remark) add(n, 'idle-line', `"${remark}" is only a note, so it could stand anywhere.`)
    else if (lines.slice(0, -1).some(line => SHOWS.test(line)) && /^(?:(?:let|var|const|int|double|String)\s+)?[A-Za-z_]\w*\s*[+*/-]?=(?!=)/.test(last)) add(n, 'idle-line', `Nothing after "${last}" uses it, so it changes nothing and could stand anywhere.`)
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
    if ((plan.subject === 'maths' || plan.subject === 'science') && STEPS.test(prompt)) add(n, 'orders-steps', 'This has them sort the steps of a method, and nobody learns a method by sorting it. Some of the steps would work in another order too.')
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
  if (makes?.some(kind => offers.get(kind)) && !pages.some(page => plan.subject === 'code' ? worksWithCode(page) : makes.includes(page.kind))) {
    add(null, 'only-picks', plan.subject === 'code' ? 'Give the learner a program to trace, change or write.' : 'The learner never writes any words themselves.')
  }
  pages.forEach((page, n) => {
    const seen = page.kind === 'plot' || page.before?.some(part => 'figure' in part) || (page.input as { figure?: unknown })?.figure
    const told = !seen && PICTURED.exec(proseOf(saidIn(page)))
    if (told) add(n, 'nothing-to-see', `This says "${told[0]}", and there is nothing to look at on the page.`)
  })

  const met = [...plan.lessons.slice(0, at).flatMap(one => one.words), ...own?.words ?? [], ...extra].map(one => one.word)
  // What this course itself explains is new here, whatever the level.
  const taught = new Set(plan.lessons.flatMap(one => one.words.map(({ word }) => root(word))))
  const fine = [...met, ...plan.knows, plan.topic, ...broughtBy(plan).filter(word => !taught.has(root(word)))]
  const roots = new Set(fine.flatMap(word => [root(word), ...word.split(/[\s/(),]+/).map(root)]))
  const later = plan.lessons.slice(at + 1).flatMap(one => one.words.map(({ word }) => ({ word, lesson: one.name }))).filter(({ word }) => waitsItsTurn(plan.subject, word))
  const special = specialOf(plan.subject)
  const flagged = new Set<string>()
  const flag = (page: number, word: string, message: string) => {
    if (flagged.has(root(word)) || roots.has(root(word))) return
    flagged.add(root(word))
    add(page, 'word-unexplained', message)
  }
  pages.forEach((page, n) => {
    const said = proseOf(saidIn(page))
    for (const { word, lesson: name } of later) if (CAPITALS.test(word) ? new RegExp(`\\b${word}s?\\b`).test(said) : has(said, word)) flag(n, word, `"${word}" is not explained until "${name}". It stands in ${around(said, word)}.`)
    // An f-string is a word of its own, and the page that names it says what it is.
    const alone = said.replace(/\bf-strings?\b/gi, '')
    for (const word of special) if (has(alone, word)) flag(n, word, `"${word}" is used in ${around(said, word)}, and nothing has said what it means.`)
  })

  const old = new Set([...plan.lessons.slice(0, at).flatMap(one => one.words.map(({ word }) => word)), ...plan.knows, ...(course?.lessons ?? []).filter(one => one.id !== lesson.id).flatMap(one => one.pages.flatMap(boldIn))].map(root))
  pages.forEach((page, n) => {
    const fresh = [...new Map(boldIn(page).map(word => [root(word), word]))].filter(([key]) => !old.has(key))
    // "Circuit", "open circuit" and "closed circuit" are one word and its forms.
    const words = fresh.map(([, word]) => word).filter(word => !fresh.some(([, other]) => other !== word && has(word, other)))
    if (page.kind === 'text' && words.length > NEW_ON_A_PAGE) add(n, 'many-new-words', `This page brings ${words.length} new words: ${words.map(word => `"${word}"`).join(', ')}. ${NEW_ON_A_PAGE} is the most.`)
    for (const [key] of fresh) old.add(key)
  })

  // A new word is shown and explained before a page asks for it.
  for (const { word } of [...own?.words ?? [], ...extra]) {
    const uses = pages.map(page => has(saidIn(page), word))
    const first = uses.indexOf(true)
    if (first >= 0 && !explains(pages[first]!, word)) add(first, 'word-asked-first', `This asks about "${word}" before anything has explained it.`)
  }
  return problems
}

/** Something a test of a web page looks for that stands nowhere on the lesson page. */
function notAskedFor(page: PageDoc): string | null {
  const { prompt = '', above = '', code = '', below = '', tests = [] } = page.input as { prompt?: string; above?: string; code?: string; below?: string; tests?: { text?: string; has?: Record<string, string>; style?: Record<string, string> }[] }
  const told = [prompt, above, code, below, JSON.stringify(page.before ?? [])].join('\n').toLowerCase().replace(/\s+/g, ' ')
  const wanted = tests.flatMap(({ text = '', has = {}, style = {} }) => [text, ...Object.values(has), ...Object.values(style)])
  return wanted.find(value => value.trim() && !told.includes(value.trim().toLowerCase().replace(/\s+/g, ' '))) ?? null
}

/** Code that decides, or uses a value it was given, tried with one set of values only. */
function triesOneCase(input: unknown): boolean {
  const { language, above = '', solution = '', tests = [] } = input as { language?: string; above?: string; solution?: string; tests?: { when?: object; types?: string[]; run?: string; prints?: string; gives?: unknown }[] }
  if (language === 'html' || tests.every(test => test.prints === undefined && test.gives === undefined)) return false
  if (tests.some(test => test.run || Object.keys(test.when ?? {}).length) || new Set(tests.map(({ types }) => types?.join('\n'))).size > 1) return false
  const names = solution.split(/[^\w$]+/)
  // One it only writes over, as in "price = 4", comes out the same whatever it was.
  return names.includes('if') || names.includes('input') || valuesIn(above).some(name => names.includes(name) && !solution.split('\n').some(line => line.trim().startsWith(`${name} = `)))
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

