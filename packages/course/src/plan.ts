// A course an AI makes is planned before it is written. ChatGPT is not made to read a server's skills, and most apps
// show their AI only the first lines of its instructions; what every AI does read is the answer to its own call. So
// the ways of teaching are handed out in answers, at the moment each is needed: how the subject is taught, before the
// plan; how a page is written, before the first lesson; what comes next, after each one.
import { z } from 'zod'
import { LEVEL_NOTES, REFERENCES, SKILLS, SUBJECT_NOTES } from './directions.js'
import { onlyAsks, onlyPoints, repliesIn, saidAgain } from './certain.js'
import { craftFixes, isCrowdedName, isReading, NUMBERED, sameWay } from './craft.js'
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import { EXAMPLE_LESSONS } from './example-lessons.js'
import { graphsWritten } from './figures/graph-answers.js'
import { goalSaid, poorToTry, slidesTo, widened } from './kinds/change-and-see.js'
import { mendedPuzzle, withoutClues } from './kinds/solve-clues.js'
import type { KindRegistry } from './kinds.js'
import { isLevel, LEVEL_NAMES, LEVELS, type Level } from './level.js'
import { courseNameProblem, subjectWords } from './names.js'
import { moneySaid } from './money.js'
import { closedType, OPEN_TYPES } from './course-types.js'
import { shelfOf, subtypeIn, subtypeOf } from './subjects.js'
import { lookFor, PICTURE_ASK, pictureFor } from './pictures.js'
import { ALL_OFFERED, ALONE, howAnswered, somethingToMake, wordsFor, type Offers } from './offered.js'
import { rulesOf, WORK_LANGUAGES } from './languages/index.js'
import { valuesIn } from './parts/write-code/declaration.js'
import type { Problem } from './problems.js'
import { askedOn, askedTooLong, QUESTION, questionJoined } from './question.js'
import { DOING_FOR_EACH, inEnglish, proseOf, saidIn, TELLING, wordCount } from './said.js'

export { EXAMPLE_LESSONS }

/** What a course can be about. Each has its notes in directions/subjects.md and a whole lesson in example-lessons.ts. */
export const SUBJECT_KEYS = ['code', 'language', 'maths', 'science', 'history', 'writing', 'other'] as const
export type Teaching = (typeof SUBJECT_KEYS)[number]
const SUBJECT_NAMES: Record<Teaching, string> = {
  code: 'Computing', language: 'Languages', maths: 'Math', science: 'Science', history: 'History', writing: 'English', other: 'Other',
}

/** The most lessons in one plan. A bigger subject is made a part at a time, so each part is good. */
export const PLAN_LESSONS = 8
export const LESSON_PAGES = { least: 5, most: 12 } as const
const WORDS_A_LESSON = 5
const LESSON_WORDS = 750
/** The most words on a page that asks, choices included. */
const ASKING_WORDS = 90

export const PlannedWord = z.object({ word: z.string().trim().min(1).max(60), means: z.string().trim().min(1).max(240) })
export type PlannedWord = z.infer<typeof PlannedWord>
export const PlannedLesson = z.object({
  name: z.string().trim().min(1).max(80),
  can: z.string().trim().min(1).max(200).describe('What they can do after it.'),
  asks: z.string().trim().max(200).optional().describe('Required. What they wonder after the tries: "Why 30 lines?"'),
  teach: z.string().trim().min(1).max(600).describe('Its answer.'),
  by: z.string().trim().max(300).optional().describe('Required. The page they find it out on, its kind first: "keypad: how long one pump takes, then two".'),
  words: z.array(PlannedWord).max(12).default([]).describe('Its name in a beginner\'s book, if any, and new words, with meanings.'),
  trap: z.string().trim().max(240).optional().describe('Required. The usual mistake, and the answer it gives.'),
  source: z.string().trim().max(300).optional().describe('The page you read for it.'),
})
export const PlanInput = z.object({
  subject: z.enum(SUBJECT_KEYS).describe(`Its type. A new one: only ${SUBJECT_KEYS.filter(key => Object.hasOwn(OPEN_TYPES, SUBJECT_NAMES[key])).join(' and ')} for now.`),
  topic: z.string().trim().min(1).max(80).describe('Like "Java".'),
  subtype: z.string().max(40).optional().describe('Only when one truly fits, like Algebra or Python.'),
  level: z.enum(LEVELS).optional().describe('Required. What they said, or what their request shows.'),
  learner: z.string().trim().min(1).max(300).describe('Who it is for and what they know.'),
  request: z.enum(['ready', 'open', 'school']).optional().describe('ready: you know the level and what they want, or asked already, or they want to begin. open: not yet. school: a test, class or assignment, and you have not asked for the task sheet.'),
  key: z.string().max(40).optional().describe('From the first answer.'),
  name: z.string().trim().min(1).max(80).optional(),
  picture: z.array(z.string().trim().min(1).max(60)).max(8).optional(),
  goal: z.string().trim().min(20).max(280).optional().describe('What they can do at the end.'),
  knows: z.array(z.string().max(60)).max(40).optional().describe('Words they know already.'),
  lessons: z.array(PlannedLesson).optional(),
  later: z.array(z.string().max(80)).max(12).optional().describe('Parts for later, by name.'),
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
  later: string[]
  lessons: (z.infer<typeof PlannedLesson> & { id: string })[]
  /** Refused lessons, by id, so that mending one takes only its changed pages. */
  drafts?: Record<string, { pages: Record<string, unknown>[]; words: PlannedWord[]; /** The pages its refusal named. */ refused?: number[] }>
}

/** Whether a word that a later lesson explains may not be used before it. An everyday word ("battery", "double", "text")
 *  is fair at any time, so only the ones on the subject's own list wait, and names made of capitals, like DNS. */
const waitsItsTurn = (subject: Teaching, word: string) => subject !== 'language' && (CAPITALS.test(word) || specialOf(subject).includes(word.toLowerCase()))
const CAPITALS = /^[A-Z][A-Z0-9]{1,5}$/

/** One part of the skill, by its heading, so that an AI is given each at the moment it is needed. */
function part(name: 'Ask' | 'Plan' | 'Write' | 'Look back'): string {
  const found = SKILLS[0]!.body.split(/^(?=## )/m).find(one => one.startsWith(`## ${name}\n`))
  if (!found) throw new Error(`The skill has no part called "${name}".`)
  return found.trim()
}
/** How a topic is taught. Clue puzzles have a way of their own under any subject: letters, terms and sums are no use there. */
export type Way = Teaching | 'puzzles'
const CLUE_PUZZLES = /\b(?:(?:logic|clue|deduction|ordering) (?:puzzles?|grids?|problems?)|riddles?|clues|deduction)\b/i
const PROVED = /gates?|circuits?|formal|symbolic|proposition|predicate|boolean|truth|proofs?|program|fallac|argument/i
export const wayOf = (subject: Teaching, topic: string): Way =>
  ((subject === 'maths' || subject === 'other') && (CLUE_PUZZLES.test(topic) || (/\blogic(?:al)?\b/i.test(topic) && !PROVED.test(topic))) ? 'puzzles' : subject)

/** Why a new course cannot be planned, or null. Clue puzzles are a type of their own, and not open yet. */
export const closedPlan = ({ subject, topic }: Pick<PlanInput, 'subject' | 'topic'>) =>
  closedType(wayOf(subject, topic) === 'puzzles' ? 'Puzzles' : SUBJECT_NAMES[subject], topic)

const BEGINS = /\b(?:beginn\w*|never|new to|no (?:experience|background|knowledge)|from (?:scratch|zero|nothing|the start)|first time|knows? nothing|not (?:yet )?(?:written|coded))\b/i
/** The lessons of a topic in a good order, for the topics asked for most. A beginner's plan is about the first part, so
 *  the parts after it are only named. */
export function orderFor(subject: Teaching, topic: string, learner = ''): string | undefined {
  const own = REFERENCES.filter(one => one.subject === (wayOf(subject, topic) === 'puzzles' ? 'maths' : subject))
  // A language nobody wrote an order for still starts with the same first phrases.
  const text = (own.find(one => one.when && new RegExp(one.when, 'i').test(topic)) ?? own.find(one => !one.when))?.text
  const [first, ...later] = text?.split(/\n+(?=## Part [2-9])/) ?? []
  return !later.length || !BEGINS.test(learner) ? text : `${first}\n\nLater parts: ${later.map(one => /^## Part \d+: (.+)/.exec(one)?.[1]).join('; ')}.`
}

/** Shows that the answer with the teaching in it was seen, for this subject at this level. It changes when the teaching does. */
export function keyOf(subject: Teaching, level: Level): string {
  let hash = 5381
  for (const char of SUBJECT_NOTES[subject]! + LEVEL_NOTES[level]! + part('Plan')) hash = (Math.imul(hash, 33) ^ char.codePointAt(0)!) >>> 0
  return `${subject}-${level}-${hash.toString(36).slice(-4)}`
}

const SAYS_LEVEL: [Level, RegExp][] = [
  ['university', /\b(?:universit\w*|college|undergrad\w*|bachelor\w*|master'?s|phd|degree)\b/i],
  ['high-school', /\b(?:high[- ]school\w*|secondary school|gcses?|a-?levels?|ap (?:calculus|physics|chemistry|biology|statistics|history)|sat|(?:9|1[0-2])th[- ]grade\w*|grade (?:9|1[0-2]))\b/i],
  ['middle-school', /\b(?:middle[- ]school\w*|junior high|[6-8]th[- ]grade\w*|grade [6-8])\b/i],
  ['elementary', /\b(?:elementary|primary school|(?:1st|2nd|3rd|4th|5th)[- ]grade\w*|grade [1-5]|kids?|child(?:ren)?)\b/i],
  ['professional', /\b(?:professional\w*|at work|(?:for|in) (?:my|their|his|her|a) (?:job|work)|on the job|certifi\w+)\b/i],
  ['advanced', /\badvanced\b/i], ['intermediate', /\bintermediate\b/i],
]
/** The level of a course whose AI did not say one: the one its key was given for, what it says of the learner, or the
 *  usual one. An older MCP has no field for it. */
export function levelOf({ subject, level, key = '', learner = '' }: Pick<PlanInput, 'subject'> & { level?: Level; key?: string; learner?: string }): Level {
  if (level) return level
  const given = key.slice(subject.length + 1).replace(/-[^-]+$/, '')
  if (isLevel(given)) return given
  const years = Number(/\b(\d{1,2})[- ]years?[- ]olds?\b/i.exec(learner)?.[1])
  if (years && years < 19) return years < 11 ? 'elementary' : years < 14 ? 'middle-school' : 'high-school'
  return SAYS_LEVEL.find(([, said]) => said.test(learner))?.[0] ?? (['maths', 'science', 'history', 'writing'].includes(subject) ? 'high-school' : 'beginner')
}

/** What a level takes as known, how it speaks and what it asks; and one explanation written for it. */
function levelNotes(level: Level): { ways: string; did: string; explanation: string } {
  const [ways, did, ...explanation] = LEVEL_NOTES[level]!.split(/\n\n(?!- )/)
  return { ways: ways!, did: did!, explanation: explanation.join('\n\n') }
}

const EXAMPLE = {
  name: 'Change the Price', can: 'change a stored price and say what prints',
  asks: 'Why does the 9 stay on the screen when `price` is 7 now?',
  teach: '`print` shows what `price` holds at that moment, and nothing goes back to change it',
  by: 'keypad: work out what the second print shows',
  words: [{ word: 'variable', means: 'a name for a value the program keeps' }], trap: 'thinking the first print changes too, and answering 9 and 9',
}

/** The pages a lesson of each subject can turn on, for its plan. */
const LEARNED_BY: Record<Way, readonly (readonly [kind: string, does?: string])[]> = {
  code: [['workspace', 'write a real program, a whole lesson in one page'], ['logic-gates', 'finish a circuit of gates, then watch the signal run'], ['drive-rover', 'finish a program, then watch a rover drive just as it says'], ['run-code', 'make it do this'], ['keypad', 'what does it print'], ['fill-gaps', 'finish the line'], ['put-in-order', 'build the program'], ['choose-one', 'what does the screen show']],
  language: [['fill-gaps', 'say it'], ['match-pairs', 'tell them apart'], ['put-in-order', 'build the talk'], ['choose-one', 'what does it mean here']],
  maths: [['change-and-see', 'set amounts until a result is right; Syntax works it out'], ['take-hold', 'pull, tap or take apart the picture itself'], ['logic-gates', 'finish a circuit of gates, then watch the signal run'], ['keypad'], ['plot', 'move a line or a point'], ['choose-points', 'find the place on a graph'], ['move-shape', 'say how a shape moves, then watch it do so'], ['build-from-tiles'], ['choose-one', 'which graph fits a rule, which is larger']],
  puzzles: [['solve-clues', 'work out an order or a match'], ['choose-many', 'every place that is still open'], ['keypad', 'how many are left'], ['choose-one', 'what is sure']],
  science: [['change-and-see', 'set things up and watch what happens; Syntax works it out from your formula, and draws circuits'], ['solve-clues', 'work an order out from evidence'], ['plot'], ['keypad'], ['put-in-order'], ['choose-one', 'what happens now']],
  history: [['put-in-order', 'what led to what'], ['solve-clues', 'work it out from evidence'], ['choose-one', 'decide as they had to'], ['fill-gaps']],
  writing: [['fill-gaps', 'finish the sentence'], ['put-in-order', 'build the paragraph'], ['match-pairs'], ['choose-one', 'which one works']],
  other: [['change-and-see', 'set things up and watch what happens; Syntax works it out from your formula'], ['solve-clues', 'work out an order or a match'], ['put-in-order'], ['keypad'], ['match-pairs'], ['choose-one', 'what to do now']],
}
/** Pages on which something moves under the learner's hand. Where a subject is about how things behave, half its lessons
 *  turn on one. Without change-and-see that is too much to ask, and small questions about one thing find the idea out. */
const MOVING = ['change-and-see', 'take-hold', 'plot', 'solve-clues']
const turnsOn = (way: Way, offers: Offers): string[] =>
  MOVING.filter(kind => offers.get(kind) && (kind !== 'take-hold' || way === 'maths') && (way === 'puzzles' ? kind === 'solve-clues' : (way === 'science' || way === 'maths') && offers.get('change-and-see')))
/** The language a course is on that a workspace runs, if it is one. */
const workIn = (topic: string) => WORK_LANGUAGES.find(name => new RegExp(`\\b${name}\\b`, 'i').test(topic))
/** Kinds whose programs are always Python. */
const IN_PYTHON = ['run-code', 'drive-rover']
/** What only some languages can be written on. */
const runsHere = (kind: string, way: Way, topic: string) => kind === 'workspace' ? way === 'code' && !!workIn(topic) : !IN_PYTHON.includes(kind) || workIn(topic) !== 'java'
const byAsking = (way: Way, offers: Offers) => LEARNED_BY[way][0]![0] in { 'change-and-see': 1, 'solve-clues': 1 } && !offers.get(LEARNED_BY[way][0]![0])
const FOUND_BY_ASKING = 'They find an idea out on two or three small questions about one picture or case, with one thing changed each time: 1 pump, then 2, then 4. Then one text page answers the one thing they ask now.'
function foundOn(way: Way, topic: string, offers: Offers, rover: boolean): string {
  const pages = LEARNED_BY[way].filter(([kind]) => offers.get(kind) && runsHere(kind, way, topic) && !(kind === 'logic-gates' && !LOGIC.test(topic)) && !(kind === 'drive-rover' && !rover) && !(way === 'maths' && DRAWS.includes(kind) && !DRAWN.test(topic)))
  const turns = turnsOn(way, offers).join(', ').replace(/, ([^,]+)$/, ' or $1')
  return `The pages it can be learned by: ${pages.map(([kind, does]) => (does ? `${kind} (${does})` : kind)).join(', ')}.${turns && ` Half the lessons or more turn on ${turns}.`}${byAsking(way, offers) ? ` ${FOUND_BY_ASKING}` : ''}`
}
/** The kinds of page a plan says a lesson is learned by: "plot or change-and-see: ..." names two, and either will do. */
const namedBy = (lesson: { by?: string } | undefined) =>
  [...(lesson?.by ?? '').split(':')[0]!.matchAll(/[a-z]+(?:-[a-z]+)*/g)].map(([kind]) => kind).filter(kind => kind in USEFUL && kind !== 'text')
const learnedBy = (lesson: { by?: string } | undefined, offers: Offers) => namedBy(lesson).filter(kind => offers.get(kind))

/** Its one page is the whole lesson. */
const standsAlone = (lesson: { by?: string } | undefined, offers: Offers) => learnedBy(lesson, offers).some(kind => ALONE.includes(kind))

const isClaude = (app: string | undefined) => /\bclaude\b/i.test(app ?? '')
/** In Claude nobody is asked for a level. An AI handed the question asks it, whatever the lines after it say, so Claude
 *  is handed one without it. */
const ASK_IN_CLAUDE = `## Ask

If what they want is open, ask in one short, friendly message with bullets to pick from. Then call nothing until they reply:

> Happy to! What would you like to do first?
> - play songs with friends
> - see why chords fit together
>
> Or say "just start".

Never ask for a level, grade, year or age. Take the level from what they wrote, and say in one line which it is and that they can change it.

For a test, a class or an assignment, ask for the task sheet; the course teaches them to do it and never writes it.

Ask once, in their language, and nothing they have told you. Choose the rest, and say so in one line.`
const askPart = (app: string | undefined) => (isClaude(app) ? ASK_IN_CLAUDE : part('Ask'))

/** The answer when the request leaves open what would change the course. It holds no teaching, so there is nothing to
 *  go on with but the question; "ready" always goes on, so nobody is asked twice or kept from beginning. */
export const askFirst = (app?: string) => [
  `Nothing is planned yet. If the person has answered a question of yours in this chat${isClaude(app) ? ', or only their level is open' : ''}, do not ask${isClaude(app) ? '' : ' again'}: call plan_course now with subject, topic, level, learner and request "ready", and no lessons yet. If not, ask them first.`,
  askPart(app),
  'When they have replied, call plan_course again with request "ready", the level, what they said in "learner", and no lessons yet.',
].join('\n\n')

const withWord = (topic: string) => subjectWords(topic).map(word => `"${word}"`).join(' or ') || 'the word for its subject'

/** How a course is planned, and what to send. An older caller says nothing about the request, so it is told when to ask. */
export function howToPlan({ subject, topic, request, learner, ...sent }: Pick<PlanInput, 'subject' | 'topic' | 'request'> & { level?: Level; learner?: string; goal?: string }, app?: string, offers: Offers = ALL_OFFERED): string {
  if (request === 'open' || request === 'school') return askFirst(app)
  const order = orderFor(subject, topic, learner)
  const way = wayOf(subject, topic)
  const level = levelOf({ subject, learner, ...sent })
  return [
    `Nothing is saved yet. Read this, then call plan_course again with the same subject, topic and learner, key "${keyOf(subject, level)}", level "${level}", name, picture, goal and lessons. Look nothing else up: that answer shows every kind of page and a whole lesson.`,
    ...(request ? [] : [askPart(app)]),
    wordsFor(part('Plan'), offers),
    `## This level: ${LEVEL_NAMES[level]}\n\n${sent.level ? '' : `You did not say a level, so Syntax took this one. If it is another (${LEVELS.join(', ')}), call plan_course again with it and no lessons.\n\n`}The first lesson starts here. Nothing from the years before it, unless they asked for the basics.\n\n${levelNotes(level).ways}`,
    `## This subject\n\n${wordsFor(SUBJECT_NOTES[way]!, offers)}`,
    ...(order ? [`${wordsFor(order, offers)}\n\nPlan the first 5 that this learner needs, in this order, and name the rest in "later".`] : []),
    foundOn(way, topic, offers, isDriven({ topic, learner, goal: sent.goal })),
    `The course's "name": 2 to 5 words, at most 32 letters, for a card that says nothing else, so ${withWord(topic)} is in it. The rest makes them want to know: "Percentages at the Till", "Python Talks Back". No colon, no "from Scratch", and nothing that hides the subject, like "Why the Water Leaves".\n"picture": ${PICTURE_ASK}`,
    `One lesson of a plan looks like this:\n${asWritten(offers.get('keypad') ? EXAMPLE : { ...EXAMPLE, by: 'choose-one: say what the second print shows' })}`,
  ].join('\n\n')
}

export const slug = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '')

const EMPTY_NAME = /^(?:(?:course )?(?:introduction|intro|overview|conclusion|summary|recap|review|basics|getting started|welcome|wrap[- ]?up)(?: (?:to|of)\b.*)?|why learn .*|about (?:this|the) course)$/i
const CANNOT_WATCH = /^(?:understand|know|learn|be (?:aware|familiar)|appreciate|get to know|explore|discover|study|see what)\b/i

export const planFixes = {
  'plan-too-long': `Keep the first ${PLAN_LESSONS} at most, and name the rest in "later". You can plan the next part when this one is made.`,
  'plan-empty': 'Send "name", "goal" and "lessons", as the first answer showed.',
  'plan-name': '2 to 5 words, at most 32 letters, no colon: the subject by its own word, and what they will find out or be able to do, "Percentages at the Till".',
  'plan-picture': 'Send five others that people link with this subject and that a shop would sell or a book would print: a whole object or a sign, in one or two plain words, "gold anchor", "red kettle".',
  'plan-empty-lesson': 'Leave it out, or name it after what the learner does in it. The first lesson already teaches something.',
  'plan-cannot-watch': 'Start with something you could watch them do: predict, build, find, solve, order, say, explain, choose.',
  'plan-crowded': `Split it. A lesson explains one thing and at most ${WORDS_A_LESSON} new words.`,
  'plan-no-trap': 'Send "trap": what people usually get wrong here, and the answer it gives them.',
  'plan-no-question': 'Send "asks", or begin "teach" with it: what a learner wonders after the first tries, as a question, and "teach" is its answer. For a lesson on ice: "Why does ice float when a stone sinks?"',
  'plan-no-page': 'Send "by": the kind of page they find it out on, and what they do there.',
  'plan-other-page': 'Start "by" with one of these, and what they do there: {asks}.',
  'plan-nothing-moves': 'Give more lessons a "by" where they set something up and see what comes of it: "change-and-see: ...", with what they set and what they are after. In a course on puzzles that page is "solve-clues: ...".',
  'plan-crowded-name': 'Name what happens in it, one thing: "Stop One Early". If it holds several subjects, make each its own lesson.',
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
    const others = namedBy(lesson)
    if (others.length && !learnedBy(lesson, offers).length) add(`${at}.by`, 'plan-other-page', `New pages are not made as ${others[0]}.`)
    if (waits && lesson.words.length > WORDS_A_LESSON) add(`${at}.words`, 'plan-crowded', `"${lesson.name}" needs ${lesson.words.length} new words.`)
    let id = slug(lesson.name) || `lesson-${taken.length + n + 1}`
    for (let twin = 2; ids.has(id); twin++) id = `${slug(lesson.name).slice(0, 52)}-${twin}`
    ids.add(id)
    return { ...lesson, id }
  })
  const moving = lessons.filter(lesson => learnedBy(lesson, offers).some(kind => MOVING.includes(kind))).length
  if ((input.subject === 'science' || input.subject === 'maths') && offers.get('change-and-see') && lessons.some(one => one.by) && moving < Math.floor(lessons.length / 2)) add('lessons', 'plan-nothing-moves', `In ${moving} of ${lessons.length} lessons the learner sets something up and sees what happens, and half is the least.`)
  if (problems.length) return { ok: false, problems }
  return {
    ok: true,
    plan: {
      subject: input.subject, topic: input.topic, ...(input.subtype ? { subtype: input.subtype } : {}), level: levelOf(input), learner: input.learner, name: input.name!, ...(input.picture ? { picture: input.picture } : {}), goal: input.goal!,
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
const ANGLES = /\b(?:trig\w*|sines?|cosines?|tangents?|soh|pythag\w*|hypotenuse|right(?:-angled)? triangles?|circles?|circumference|cylinders?|cones?|spheres?|elevation)\b/i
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
    const one: any = typeof sent === 'string' ? { [words]: sent } : sent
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
  const choices = named(input.choices, 'label') as Loose[]
  // An answer may also be told by the words of its choice.
  const idOf = (answer: unknown) => (choices.some(one => one?.id === answer) ? answer : choices.find(one => one?.label === answer)?.id ?? answer)
  const right = choices.filter(one => one?.right === true).map(one => one.id)
  const answer = input[key] ?? (key === 'answers' ? (right.length ? right : undefined) : right.length === 1 ? right[0] : undefined)
  if (answer === undefined) return { ...input, choices }
  return {
    ...input, [key]: Array.isArray(answer) ? answer.map(idOf) : idOf(answer),
    choices: choices.map(one => { if (!one || typeof one !== 'object') return one; const { right: _, ...rest } = one; return rest }),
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

/** What a page has beside the fields of its kind. */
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
    if (!page?.input || typeof page.input !== 'object' || !('before' in page.input)) return laidOut(page)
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
    if (tidy.kind === 'change-and-see') tidy.input = goalSaid(widened(tidy.input, JSON.stringify(tidy.before ?? '')))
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
    if (tidy.kind === 'fill-gaps' && Array.isArray(tidy.input?.answers) && Array.isArray(tidy.input.extra) && !tidy.input.instead) {
      const extra = tidy.input.extra.filter((tile: unknown) => !tidy.input.answers.includes(tile))
      const replied = (Array.isArray(tidy.input.mistakes) ? tidy.input.mistakes : []).map((mistake: Loose) => mistake?.put).filter((tile: unknown) => typeof tile === 'string' && !tidy.input.answers.includes(tile))
      tidy.input = { ...tidy.input, extra: extra.length ? extra : [...new Set(replied)] }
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

/** A field the kind of page does not have is left out, not refused: it changes nothing, and asking for it back costs a
 *  whole answer. Where something is missing too it may be that thing under another name, so then it is said. */
export function withoutExtras(pages: unknown, kinds: KindRegistry): unknown {
  if (!Array.isArray(pages)) return pages
  return pages.map(page => {
    const read = kinds.get(page?.kind)?.input.safeParse(page.input)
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
  if (!draft || sent.length >= draft.pages.length) return whole
  // A weak AI told of pages 1 and 4 may send 2 and 5. Taken at its word, it would spoil two good pages and mend none.
  const refused = draft.refused ?? []
  const names = (by: number) => refused.length > 0 && refused.every(at => changes.some(({ n, said }) => said && n === at + by))
  if (!names(0) && names(1) && changes.every(({ n = 0, said }) => said && n > 0)) for (const change of changes) change.n! -= 1
  // Just the refused pages again, in their order and of their kinds, with no number or with it in the wrong place.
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
  'lesson-short': `Let them try it two or three times, name it, then have them use it a step harder each time. ${LESSON_PAGES.least} to ${LESSON_PAGES.most} pages.`,
  'ends-telling': 'End on a question: a new case where the usual mistake gives a tempting answer. The last thing said goes in its "why".',
  'telling-long': 'Keep the one thing they ask after those questions, its answer and its name. A second why is another page, with something to do in between. Add nothing.',
  'workspace-not-alone': 'Send the workspace as the only page of its lesson, with the explaining in its "teach". What the other pages do goes in a lesson before it.',
  'not-explained': 'Add a text page after the first two or three questions, 35 words at most: the one thing they ask then, its answer, and its name if a beginner\'s book has one.',
  'opens-telling': 'Start with the page after it, so they try first. What they need to try it goes in its question or its picture.',
  'many-new-words': 'Keep the word this page is about. Take the others out of it, and give each to the page where it is first used, with its meaning in a short sentence before the question.',
  'tells-more': `Leave a text page out, or make it a page to do: ${DOING_FOR_EACH} pages to do for each page to read.`,
  'lesson-long': 'Cut what the next lesson does not need, or plan a second lesson for the rest with plan_course.',
  'word-unexplained': 'Say it in everyday words, or explain it on this page and send it in "words" with its meaning.',
  'word-asked-first': 'Ask it without that word, and name it on the text page after. Or say what it means in a short sentence before the question.',
  'only-picks': 'Turn one or two of the questions into fill-gaps, so the learner writes part of it from tiles. For a program, write-code does it too.',
  'mostly-picks': 'Send this page whole as another kind, on which the learner makes the answer: {makes}.',
  'not-learned-by': 'Make page 1 or 2 that page, sent whole with its "kind". The learner finds the idea out on it, before the text page names it.',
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
  'clues-in-english': 'Syntax reads and writes clues in English only. Send this page whole as another kind: {asks}.',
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
const MAKES: Partial<Record<Teaching, readonly string[]>> = { code: ['fill-gaps', 'run-code', 'write-code', 'workspace'], language: ['fill-gaps'] }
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

const explains = (page: PageDoc, word = '') => isReading(page) || page.kind === 'read-code' || ALONE.includes(page.kind) || !!page.before?.some(part => 'text' in part) || askedOn(page).lead.some(said => has(said, word))

/** Replies of one lesson that only ask, and that only ask or point, from which they are sent back. */
const ONLY_ASKING = 2
const ONLY_POINTING = 3
/** The language the course is written in. One that teaches Spanish to somebody who speaks English is in English. */
const planInEnglish = (plan: Pick<Plan, 'goal' | 'lessons'>) => inEnglish([plan.goal, ...plan.lessons.map(({ can }) => can)].join('\n'))

/** What Syntax sees in a new lesson that only the plan can show: words nobody explained, and lessons that all go the same way. */
export function lessonProblems(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc, extra: readonly PlannedWord[] = [], offers: Offers = ALL_OFFERED): Problem[] {
  const problems: Problem[] = []
  const add = (page: number | null, code: LessonCode, message: string) => void problems.push({ at: page === null ? 'pages' : `pages[${page}]`, code, message, fix: wordsFor(lessonFixes[code], offers) })
  const at = plan.lessons.findIndex(one => one.id === lesson.id)
  const own = plan.lessons[at]
  const { pages } = lesson

  const alone = pages.some(page => ALONE.includes(page.kind))
  if (alone && pages.length > 1) add(null, 'workspace-not-alone', `A workspace fills the screen and is a whole lesson, and this lesson has ${pages.length} pages.`)
  if (!alone && pages.length < LESSON_PAGES.least) add(null, 'lesson-short', `This lesson has ${pages.length} pages.`)
  if (pages.length > LESSON_PAGES.most) add(null, 'lesson-long', `This lesson has ${pages.length} pages.`)
  else {
    const words = pages.reduce((sum, page) => sum + wordCount(saidIn(page)), 0)
    if (words > LESSON_WORDS) add(null, 'lesson-long', `This lesson is ${words} words to read, and ${LESSON_WORDS} is the most.`)
  }

  if (pages.length > 1 && isReading(pages.at(-1)!)) add(pages.length - 1, 'ends-telling', 'The lesson ends by telling, so nobody knows whether the learner can do it.')
  const same = sameWay(course?.lessons ?? [], lesson)
  if (same) add(null, 'one-mould', same)
  const telling = pages.filter(page => page.kind === 'text').map(page => ({ page, words: wordCount(saidIn(page)) }))
  if (!alone && !pages.some(page => isReading(page) || page.kind === 'read-code')) {
    const wonders = plan.lessons.find(one => one.id === lesson.id)?.asks
    add(null, 'not-explained', wonders ? `No page of this lesson answers what they wonder: "${wonders}"` : 'No page of this lesson explains anything.')
  }
  for (const { page, words } of telling) if (words > TELLING.most) add(pages.indexOf(page), 'telling-long', `This page tells ${words} words, and ${TELLING.most} is the most.`)
  if (pages.length > 1 && pages[0]!.kind === 'text') add(0, 'opens-telling', 'The lesson opens by telling, before they have tried anything.')
  else if (pages.length >= LESSON_PAGES.least && telling.length > 1 && (pages.length - telling.length) < DOING_FOR_EACH * telling.length) add(pages.indexOf(telling.at(-1)!.page), 'tells-more', `${telling.length} of the ${pages.length} pages are only for reading.`)
  pages.forEach((page, n) => {
    const asks = isReading(page) || page.kind === 'read-code' || ALONE.includes(page.kind) ? 0 : wordCount(saidIn(page))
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
  const by = learnedBy(own, offers)
  const used = (kind: string) => pages.some(page => page.kind === kind) || plan.drafts?.[lesson.id]?.pages.some(page => page.kind === kind)
  if (by.length && !by.some(used)) add(null, 'not-learned-by', `The plan says this is learned by "${own!.by}", and no page is ${by.join(' or ')}.`)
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
  if (makes?.some(kind => offers.get(kind)) && !pages.some(page => makes.includes(page.kind))) add(null, 'only-picks', `The learner picks and sorts in this lesson, and never writes any ${plan.subject === 'code' ? 'code' : 'words'} themselves.`)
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

const SENTENCE = {
  prompt: 'Say what the sign means.', text: 'The pool closes ___ 9, so at 9:10 it is ___.', answers: ['at', 'shut'], extra: ['open'],
  mistakes: [{ put: 'open', say: 'You have people swimming at 9:10. Is that before 9, or after?' }], why: '9:10 is after 9.',
}

/** A page as an AI sends it. The reason stands first, so that an AI that copies the order works the answer out before it
 *  settles on one. What Syntax fills in is left out: it would be read once and written on every page. */
export function asSent(kind: string, input: Record<string, unknown>): Record<string, unknown> {
  const { worked: _, prompt, why, whyRight, ...rest } = input as Loose
  const reason = why ?? whyRight
  const right = kind === 'choose-one' ? [rest.answer] : kind === 'choose-many' ? rest.answers : undefined
  if (right) {
    delete rest.answer
    delete rest.answers
    rest.choices = rest.choices.map(({ id, ...choice }: Loose) => ({ ...choice, ...(right.includes(id) ? { right: true } : {}) }))
  }
  if (kind === 'match-pairs') rest.pairs = rest.pairs.map(({ id: _, ...pair }: Loose) => pair)
  if (kind === 'put-in-order') rest.items = rest.items.map(({ label }: Loose) => label)
  if (kind === 'keypad' && (rest.form === 'number' || rest.form === 'any')) delete rest.form
  return { ...(prompt ? { prompt } : {}), ...(reason ? { why: reason } : {}), ...rest }
}
export const flatPage = (kind: string, input: Record<string, unknown>, before: readonly object[] = []) => {
  const parts = before.map(part => ('text' in part ? part.text : 'figure' in part ? part.figure : part))
  return { kind, ...(parts.length ? { before: parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : parts } : {}), ...asSent(kind, input) }
}
const shownPage = (...page: Parameters<typeof flatPage>) => asWritten(flatPage(...page))

/** Written as in a program, with bare names and single quotes. An answer travels as JSON, where every double quote takes
 *  two signs, and this is the longest thing an AI reads. */
export function asWritten(value: unknown): string {
  if (typeof value === 'string') return value.includes("'") ? JSON.stringify(value) : `'${JSON.stringify(value).slice(1, -1).replaceAll('\\"', '"')}'`
  if (Array.isArray(value)) return `[${value.map(asWritten).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([name, one]) => `${/^\w+$/.test(name) ? name : `'${name}'`}:${asWritten(one)}`).join(',')}}`
  return String(value)
}

const USEFUL: Record<string, string> = {
  'take-hold': 'to find the idea by hand: they pull, tap or take away parts of the picture until the goal is true. The best page there is for the main idea of a lesson, where it can be handled',
  text: 'to explain what they just did, {body} with an empty line between paragraphs',
  passage: 'for a text over 120 words, such as a story, poem or source, with about four questions after it: {title, author, source, text}. A question on some of its words copies them in mark, beside kind',
  'choose-one': 'to predict or judge. To find the graph that fits a rule, send four choices with only {graph: "x^2 - 4"}, no label', 'choose-many': 'to find everything that fits: a choose-one with right: true on more than one', 'choose-points': 'to choose on a graph itself, one point or every one that fits: where it turns, where it falls, which month. {prompt, x: {min, max}, y: {min, max}, curves: [{formula}], points: [{x, y, right: true}, {x, y, hint}]}', 'move-shape': 'to slide, turn, mirror or stretch a shape: the learner fills in the move, and on Check the shape does it. {prompt, x: {min, max}, y: {min, max}, shape: [[1, 1], [1, 3], [4, 1]], moves: [{slide: [3, -2]}] or {turn: 90} or {mirror: ["x", 0]} or {stretch: 2}}', 'logic-gates': 'to finish a circuit of logic gates: "?" on outputs asks what comes out, on inputs or gates what is missing, and on Check the signal runs. {prompt, inputs: [{name: "A", is: 1}, {name: "B", is: 0}], gates: [{name: "g", is: "AND", of: ["A", "B"]}], outputs: [{from: "g", is: "?"}]}', 'drive-rover': 'to finish a short Python program and watch a rover drive a map just as it says: first commands in a row, then a while, then an if, then both. Commands: forward() drives one step, so a road from [0, 0] to [2, 0] takes two; left() and right() turn on the spot. Conditions: at_goal(), road_ahead(), road_left(), road_right(), with not. ___ is a whole command or a whole condition. Any program that gets there is right. {prompt: "Drive the rover to the star.", roads: [[[0, 0], [2, 0], [2, 2]]], start: {at: [0, 0], faces: "east"}, goals: [[2, 2]], code: "while ___:\\n    forward()\\n___\\nforward()\\nforward()", answers: ["road_ahead()", "left()"], why}. x goes east, y north, both from 0 up; the learner sees no numbers, so say "the star", never "[2, 2]". closed: [[[1, 0], [1, 1]]] shuts a road', 'match-pairs': `to tell 3 to 5 lookalikes apart: {prompt, why, pairs: [{left: '7 % 2', right: '1', hint: '% gives what is left.'}]}. hint fits any wrong one`,
  'put-in-order': 'for 3 to 6 lines of code or causes, as texts in the right order, each needing the one before. A line may come twice. Never a ranking or steps that work in another order too',
  'fill-gaps': 'to write part of a line of code or a sentence', keypad: 'to work out a number', 'build-from-tiles': 'to build a line of maths from numbers and single letters, with one = sign; never f(a)',
  'change-and-see': `to try out a circuit, a price, a force. Syntax works out the answer. A control with only a name is a switch, {name: 'gas', choices: ['Oxygen', 'Neon']} tested as gas = 'Oxygen'. Names are one_word, labels are read. Formulas: + - * / ^ = != < > and or not if(test, this, that) sqrt min(a, b, c) sin(angle * pi / 180). The goal tests a result, never a control, and the prompt says its number: "Make the bill exactly £60". It may be most(profit) or least(cost). What follows is a result too: customers = 100 - price / 2. No numbers in why`,
  'solve-clues': 'to work out an order or a match of 4 to 6 things. things stand in the right order; Syntax mixes them. Send the one or two true clues this page is about: Syntax adds more until one answer is left, so never solve or test it yourself. Clues say: is not, is 1st or 2nd, before, just before, next to, not next to. Each has other names and clues than the last',
  plot: 'to move something and see what changes', 'read-code': 'to walk through a program note by note', 'run-code': 'to finish a Python program of 3 to 8 lines, one or two holes, and watch it run. Syntax runs it with every answer: each has to run, and a wrong one has to print something else. say tells what it then did', workspace: 'to write a real program with files and tests. It is a whole lesson: send no other page. teach explains one new thing, its sample is not the answer. Syntax runs the solution before it saves, and one that fails a test is refused with what it gave',
  'write-code': 'to write and run Python, JavaScript or TypeScript. when runs the same program with another value from above, so every branch is tested. Test a function with {run: "double(4)", gives: 8} instead',
}
/** Kinds whose line above says all there is to send. */
const TOLD = ['choose-many', 'choose-points', 'move-shape', 'logic-gates', 'drive-rover', 'match-pairs']
/** Kinds that would be the wrong tool for a subject, or that no course on it ever used. */
const LEAVE_OUT: Partial<Record<Way, string[]>> = {
  code: ['passage', 'plot', 'choose-points', 'move-shape', 'build-from-tiles', 'solve-clues', 'change-and-see', 'read-code'], maths: ['passage', 'read-code', 'run-code', 'write-code', 'put-in-order', 'solve-clues'], science: ['read-code', 'run-code', 'write-code', 'build-from-tiles'],
  language: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'change-and-see', 'solve-clues'], history: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code'],
  writing: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'keypad', 'change-and-see', 'solve-clues'], other: ['build-from-tiles', 'read-code', 'run-code', 'write-code'],
  puzzles: ['passage', 'plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'put-in-order', 'change-and-see'],
}
/** Maths that is drawn, or written with letters. Percentages and chances need neither page. */
const DRAWN = /algebra|pythag|hypotenuse|equation|function|graph|slope|\blines?\b|quadratic|parabola|polynomial|factor|bracket|expand|calculus|derivative|integral|trig|\bsine|cosine|triangle|geometr|vector|\bangle|transformation|rotat|reflect/i
const DRAWS = ['plot', 'choose-points', 'move-shape', 'build-from-tiles']
/** Kinds with a long example that few lessons need. They are named, and read_kind has the rest. */
const LOOKED_UP: Partial<Record<Way, string[]>> = { other: ['plot', 'passage'], science: ['plot', 'passage'], history: ['change-and-see'] }
/** A circuit is drawn from its formulas, which nobody guesses from a page about something else. */
const CIRCUITS = /circuit|electric|voltage|\bohm/i
/** Gates belong to what a computer is made of, and to logic itself. */
const LOGIC = /\blogic(?:al)?\b|boolean|\bgates?\b|truth table|\bbinary\b|digital circuit|\badders?\b|how (?:a )?computers? work/i
/** A rover on a road shows order, loops and conditions, and nothing else about programs. */
const DRIVEN = /\bloops?\b|\bwhile\b|condition|\bif\b|\belse\b|control flow|sequence|algorithm|\brobots?\b|\brover|(?:start|begin|intro|basic|first|learn|think)\w*\b.*(?:program|cod(?:e|ing)|python)|(?:program|cod(?:e|ing)|python)\w*\b.*(?:start|begin|intro|basic|first)/i
/** A topic as wide as "Python" says nothing of it. Then what they asked for does. */
const ASKS_FOR_IT = /\bwhile[ -]loops?\b|\bif[ -]statements?\b|\brobots?\b|\brovers?\b/i
const isDriven = ({ topic, learner = '', goal = '' }: { topic: string; learner?: string; goal?: string }) => DRIVEN.test(topic) || ASKS_FOR_IT.test(`${learner} ${goal}`)
const NO_CIRCUIT = ['plot', 'solve-clues']
export const CIRCUIT_PAGES = [
  { prompt: 'Light the hall and leave the kitchen dark.', circuit: true, controls: [{ name: 'main' }, { name: 'left' }, { name: 'right' }], results: [{ name: 'kitchen', formula: 'main and left' }, { name: 'hall', formula: 'main and right' }], goal: 'hall and not kitchen', why: 'Each lamp needs a whole loop, and both loops pass through main.' },
  { prompt: 'Make exactly 1 A flow through two or more 3 Ω bulbs in a row.', controls: [{ name: 'battery', min: 3, max: 12, step: 3, unit: 'V' }, { name: 'bulbs', min: 1, max: 4 }], results: [{ name: 'current', formula: 'battery / (3 * bulbs)', unit: 'A' }], goal: 'current = 1 and bulbs >= 2', why: 'Every bulb in the row adds its resistance, so the battery has to push harder.' },
  { prompt: 'Make the thin wire give off exactly 8 W of heat.', controls: [{ name: 'batteries', min: 1, max: 9 }, { name: 'key', label: 'Switch' }], results: [{ name: 'amps', label: 'Current in both', formula: 'if(key, batteries / 3, 0)', unit: 'A' }, { name: 'copper', label: 'Heat in the copper', formula: 'amps ^ 2 * 0.01', unit: 'W' }, { name: 'thin', label: 'Heat in the thin wire', formula: 'amps ^ 2 * 4.5', unit: 'W' }], goal: 'thin = 8', why: 'The same current runs through both. The thin wire holds it back far more, so the heat comes out there.' },
]
/** Luck has to be seen to be believed, and "play" is easy to miss in a list of options. */
const CHANCES = /probabilit|chance|\bodds\b|\bdice\b/i
export const CHANCE_PAGE = {
  prompt: 'Put in 2 red balls or more, and make red exactly 25% likely.', controls: [{ name: 'red', min: 1, max: 5 }, { name: 'blue', min: 1, max: 9 }],
  results: [{ name: 'win', label: 'Chance of red', formula: '100 * red / (red + blue)', unit: '%' }], play: 'win', goal: 'win = 25 and red >= 2',
  why: 'The share of red sets the chance. The chance holds still, and the count still changes from one go to the next.',
}
/** The first programs have no function to call, so they are tested by what they print, once for each case. */
export const PROGRAM_PAGE = {
  prompt: 'Print `Child` when `age` is under 12, and `Adult` when it is not.', language: 'javascript', above: 'let age = 8', code: '// Write the check here',
  solution: 'if (age < 12) {\n  console.log("Child")\n} else {\n  console.log("Adult")\n}',
  tests: [{ prints: 'Child' }, { when: { age: 30 }, prints: 'Adult' }, { when: { age: 12 }, prints: 'Adult', hint: '12 is not under 12. Which sign leaves it out?' }],
  why: 'Only one of the two blocks runs, and 12 is not less than 12.',
}
/** The same page in Python, with a program that asks its player. */
export const ASKING_PAGE = {
  prompt: 'Ask for the capital of France. Print `Yes!` for Paris, and `No` for anything else.', language: 'python', code: '# Write the quiz here',
  solution: 'answer = input("Capital of France? ")\nif answer == "Paris":\n    print("Yes!")\nelse:\n    print("No")',
  tests: [{ types: ['Paris'], prints: 'Yes!' }, { types: ['Rome'], prints: 'No' }, { types: ['paris'], prints: 'No', hint: 'A small p is another letter to Python. Compare with "Paris".' }],
  why: '`==` compares what was typed with "Paris", and only one of the two blocks runs.',
}
/** And a web page, which is looked at instead of run. */
export const SITE_PAGE = {
  prompt: 'Add a link that says `Our menu` and leads to `menu.html`.', language: 'html', above: '<h1>Daily Bread</h1>\n<p>Baked at 6 every morning.</p>', code: '<!-- Write the link here -->',
  solution: '<a href="menu.html">Our menu</a>',
  tests: [{ find: 'a', text: 'Our menu', hint: 'What people press goes between the two tags.' }, { find: 'a', has: { href: 'menu.html' }, hint: 'Where it leads goes in `href`, inside the first tag.' }],
  why: 'The words between the tags are what people see, and `href` says where a press leads.',
}
/** What a course that makes something ends on: one of the learner's own. Any passes that is a quiz, or a page. */
export const OWN_QUIZ = {
  prompt: 'Make a quiz about something you like. Ask one question, then reply to a right answer and to a wrong one.', language: 'python', code: '# Your quiz goes here',
  solution: 'answer = input("What do cats drink? ")\nif answer == "water":\n    print("Yes!")\nelse:\n    print("No, water.")',
  tests: [{ types: ['7'] }], why: 'Press Play It and answer it, or hand it to a friend. This quiz is yours.',
}
export const OWN_SITE = {
  prompt: 'Make a page about something you like: a heading, a sentence and a list of three things.', language: 'html', above: '<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n</head>\n<body>', code: '<!-- Your page goes here -->', below: '</body>\n</html>',
  solution: '<h1>My garden</h1>\n<p>I grow things to eat.</p>\n<ul>\n  <li>Beans</li>\n  <li>Mint</li>\n  <li>Plums</li>\n</ul>',
  tests: [{ find: 'h1' }, { find: 'p' }, { find: 'li', count: 3 }], why: 'Press Save Page, then open the file. It is a real web page, and it is yours.',
}
const ownEnding = (plan: Plan, next: Plan['lessons'][number], offers: Offers): string => {
  if (next !== plan.lessons.at(-1) || !offers.get('write-code')) return ''
  const [own, needs] = plan.subject !== 'code' ? [] : /python/i.test(plan.topic) ? [OWN_QUIZ, '`input()` and `if`'] : /\bhtml|web ?(?:page|site)/i.test(plan.topic) ? [OWN_SITE, 'those tags'] : []
  return own ? `This is the last lesson, so its last page is one of the learner's own. If they have met ${needs}, send this page ${planInEnglish(plan) ? 'as it stands' : 'in the language of the course'}, after they have mended or built the whole thing once:\n${shownPage('write-code', own)}` : ''
}
const WRITES_SITE = 'to write a web page, HTML with its CSS in a <style>. The learner sees the page as they type. A test looks at it: find with text, has, count: 3, or style: {color: "brown"}. Every value a test wants stands in the prompt'
const PROGRAMS = /python|javascript|typescript|\b(?:js|ts|react|node)\b/i
const SITES = /\bhtml|\bcss\b|\bweb ?(?:page|site|dev)/i

/** Taught in maths first. */
const drawsIn = (way: Way, kinds: KindRegistry) => way === 'maths' && !!kinds.get('take-hold')

const ROUNDED_PAGE = { prompt: 'A 12 m wire runs from the top of a pole to the ground and makes an angle of 35° with the ground. How tall is the pole?', sameAs: '12 \\sin(35^\\circ)', form: 'rounded', to: 1, after: '\\text{m}', whyRight: 'The pole is opposite the angle and the wire is the hypotenuse, so $\\sin(35^\\circ) = \\frac{h}{12}$.' }
/** What is typed is drawn: a line with every key, and a side when it is checked. */
const FOLLOWS = `"answer" in a graph over it is what the learner types. In a curve the line is drawn as they type; as the end of a side or an angle it grows there on Check`
export const TYPED_PAGES = {
  side: { before: [{ plot: { x: { min: -1, max: 12 }, y: { min: -1, max: 9 }, axes: false, shapes: [
    { shape: 'segment', of: [[0, 0], [8, 0]], label: '8' }, { shape: 'segment', of: [[8, 0], [8, 6]], label: '6' }, { shape: 'angle', of: [[0, 0], [8, 0], [8, 6]] },
    { shape: 'segment', of: [[0, 0], [8, 6]], label: 'c', dashed: true }, { shape: 'segment', of: [[0, 0], ['0.8 * answer', '0.6 * answer']] },
  ] } }], input: { prompt: 'How long is side $c$?', before: 'c =', sameAs: '\\sqrt{8^2 + 6^2}', form: 'number', mistakes: [{ entry: '14', say: '8 + 6 is the way along the two short sides. Straight across is shorter.' }], whyRight: '$8^2 + 6^2 = 100$, and $10^2 = 100$ too.' } },
  line: { before: [{ plot: { x: { min: -3, max: 5 }, y: { min: -3, max: 7 }, curves: [{ formula: 'answer' }], points: [{ name: 'A', x: 0, y: 1, drag: 'none' }, { name: 'B', x: 2, y: 5, drag: 'none' }] } }],
    input: { prompt: 'Which line goes through both points?', before: 'y =', sameAs: '2x + 1', mistakes: [{ entry: '4x + 1', say: 'It climbs 4 in 2 steps, so how much in one?' }], whyRight: 'It starts at 1 and climbs 2 for every step.' } },
}
const SIDES = /triangle|pythag|hypotenuse|geometr/i
const LINES = /linear|slope|\blines?\b|graph/i
/** Of the languages there are, only the one this course is on. Its example is proved on the real engine. */
function workRow(line: string, language: (typeof WORK_LANGUAGES)[number]): string {
  const { main, libraries, advice, sample } = rulesOf(language)
  return `${line}. ${main} runs, and can bring in only its other files and ${libraries.map(library => library.name).join(', ')}.${libraries.some(library => library.large) ? ` Of these, ${libraries.filter(library => library.large).map(({ name, gives }) => `${name} gives ${gives}`).join('; ')}. Use them only when the lesson is about them: they take a while to arrive.` : ''} ${advice.join(' ')}\n  ${shownPage('workspace', sample)}`
}

/** The kinds of page. The whole lesson beneath shows most of them in use, so only the others bring an example. */
function kindsText(kinds: KindRegistry, { subject, topic, ...plan }: Plan): string {
  const way = wayOf(subject, topic)
  const shown = new Set(EXAMPLE_LESSONS[way].pages.map(page => page.kind))
  return kinds.list().filter(({ kind }) => runsHere(kind, way, topic) && (kind !== 'take-hold' || drawsIn(way, kinds)) && !LEAVE_OUT[way]?.includes(kind) && !(kind === 'solve-clues' && !planInEnglish(plan)) && !(way === 'maths' && DRAWS.includes(kind) && !DRAWN.test(topic)) && !(kind === 'logic-gates' && !LOGIC.test(topic)) && !(kind === 'drive-rover' && !(way === 'code' && isDriven({ topic, ...plan }))) && !(CIRCUITS.test(topic) && NO_CIRCUIT.includes(kind)) && (kind !== 'write-code' || PROGRAMS.test(topic) || SITES.test(topic))).map(({ kind, purpose, example }) => {
    const line = `- ${kind}: ${USEFUL[kind] ?? purpose}`
    if (kind === 'change-and-see' && CIRCUITS.test(topic)) return `${line}\n${CIRCUIT_PAGES.map(input => `  ${shownPage(kind, input)}`).join('\n')}`
    if (kind === 'change-and-see' && CHANCES.test(topic)) return `${line}. play tries a chance out 20 times\n  ${shownPage(kind, CHANCE_PAGE)}`
    if (kind === 'write-code' && !PROGRAMS.test(topic)) return `- ${kind}: ${WRITES_SITE}\n  ${shownPage(kind, SITE_PAGE)}`
    if (kind === 'write-code') return `${line}\n  ${shownPage(kind, /python/i.test(topic) ? ASKING_PAGE : PROGRAM_PAGE)}`
    if (kind === 'keypad' && ANGLES.test(topic)) return `${line}. A length or an angle that does not come out whole: write the calculation, in degrees, and Syntax works it out, takes the calculation or the number, and names the usual slips\n  ${shownPage(kind, ROUNDED_PAGE)}${SIDES.test(topic) ? `\n  ${FOLLOWS}\n  ${shownPage(kind, TYPED_PAGES.side.input, TYPED_PAGES.side.before)}` : ''}`
    if (kind === 'workspace') return workRow(line, workIn(topic)!)
    if (kind === 'keypad' && way === 'maths' && DRAWN.test(topic)) {
      const typed = SIDES.test(topic) ? TYPED_PAGES.side : LINES.test(topic) ? TYPED_PAGES.line : null
      return `${line} or an expression. Where it must be written one way, form: 'factored', 'expanded' or 'fraction'${typed ? `. ${FOLLOWS}\n  ${shownPage(kind, typed.input, typed.before)}` : ''}`
    }
    if (shown.has(kind) || TOLD.includes(kind)) return line
    if (LOOKED_UP[way]?.includes(kind)) return `${line}. Call read_kind before you use it`
    return `${line}\n  ${shownPage(kind, kind === 'fill-gaps' && subject !== 'code' ? SENTENCE : example as Record<string, unknown>)}`
  }).join('\n')
}

/** What to write now. In the chat that made the plan it is short; in a new one it is all there is. */
/** A plan made before a kind was put aside may still name it. What happens on the page is worth keeping. */
const byIn = (by: string, offers: Offers) => (namedBy({ by }).every(kind => offers.get(kind)) ? by : by.replace(/^[^:]*:\s*/, '')).replace(/[.]$/, '')
const briefOf = (plan: Plan, lesson: Plan['lessons'][number], number: number, whole: boolean, offers: Offers) => [
  `Lesson ${number}, "${lesson.name}" (lessonId "${lesson.id}").${whole ? ` After it the learner can ${lesson.can.replace(/[.]$/, '')}.` : ''}`,
  ...(standsAlone(lesson, offers) ? [`It is one page, a workspace, and nothing beside it. ${lesson.asks ? `Its "teach" answers: "${lesson.asks}"` : 'Its "teach" says one thing.'}${whole ? ` The answer: ${lesson.teach.replace(/[.]$/, '')}.` : ''} They then ${byIn(lesson.by!, offers).replace(/^[^:]*:\s*/, '')}.`]
    : lesson.asks ? [`After the first tries they wonder: "${lesson.asks}" The text page answers that and nothing else.${whole ? ` The answer: ${lesson.teach.replace(/[.]$/, '')}.` : ''}`] : whole ? [`What the text page says: ${lesson.teach.replace(/[.]$/, '')}.`] : []),
  ...(lesson.by && !standsAlone(lesson, offers) ? [`They find it out on ${byAsking(wayOf(plan.subject, plan.topic), offers) ? 'the first two or three pages, with one thing changed each time' : 'page 1 or 2'}: ${byIn(lesson.by, offers)}.`] : []),
  ...(lesson.words.length ? [`New words: ${lesson.words.map(({ word, means }) => (whole ? `${word} (${means.replace(/[.]$/, '')})` : word)).join('; ')}.`] : []),
  ...(lesson.trap ? [`Catch this mistake: ${lesson.trap.replace(/[.]$/, '')}.`] : []),
  ...(lesson.source ? [`Read ${lesson.source} first, if you can open it, for the facts. Use your own words.`] : []),
].join('\n')

/** "3 of 8" */
const madeOf = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  `${plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)).length} of ${plan.lessons.length}`

const KEEP_GOING = 'Write the lessons one at a time with write_lesson, starting now. Draft nothing first: work each answer out in its `why`, and Syntax checks the lesson and says what to mend. Do not stop, ask or report until the last is made; each one shows in Syntax as it is saved.'

/** The answer to a plan that was kept: how a page is written, and the first lesson. */
export const planKept = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry): string =>
  howToWrite(plan, course, kinds, `The plan is saved: "${plan.name}"${plan.level ? `, level ${LEVEL_NAMES[plan.level]}` : ''}, ${plan.lessons.length} lessons, courseId "${courseId}". ${KEEP_GOING}`, false)

/** The answer in a new chat about a course whose plan is not finished: all it takes to write the next lesson. */
export const planGoesOn = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry): string =>
  howToWrite(plan, course, kinds, `This course has a plan: "${plan.name}", courseId "${courseId}", ${madeOf(plan, course)} lessons made. Go on with it now; there is nothing to read or plan again. ${KEEP_GOING} Only if the person wants other lessons than the ones left, call plan_course with this courseId, key "${keyOf(plan.subject, levelOf(plan))}", level, name, goal and the new lessons.`, true)

function howToWrite(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry, start: string, whole: boolean): string {
  const next = nextLesson(plan, course)
  const way = wayOf(plan.subject, plan.topic), example = EXAMPLE_LESSONS[way]
  const level = levelOf(plan)
  const { ways, did, explanation } = levelNotes(level)
  return [
    start,
    wordsFor(part('Write'), kinds),
    `# Explaining at this level: ${LEVEL_NAMES[level]}\n\n${whole ? `${ways}\n\n` : ''}The questions explain, each with its reason after it. Then one text page says what they could not say yet. Here is one.\n\nWhat they had just done: ${did}\n\nThe text page after it:\n\n> ${explanation.replaceAll('\n', '\n> ')}\n\nIt names one new word at most; explain another in a short sentence before the question that first uses it. Speak to the learner as "you"; a scene has a named person only when two have to be told apart.`,
    `# The kinds of page\n\nThis is all you need of them; there is nothing to look up.\n\n${kindsText(kinds, plan)}\n\n"before" is the picture over a question, never words: ${plan.subject === 'code' ? "[{type:'code',language:'java',code:'...'}]" : "[{type:'bars',title:'...',bars:[{label:'...',value:3}]}], each label 12 letters at most"}.\n\nAn answer is best in a few words. Make it long only when the answer itself has to be (a proof, a paragraph to judge, a piece of code), then make all of them on that page alike in length and different from their first words on, so that they can be told apart before they are opened.`,
    `# One whole lesson\n\nThis is how good a lesson should be. Take its shape and its care, not its words.${example.level === level ? '' : ` It is for ${LEVEL_NAMES[example.level]}; yours takes the steps, terms and questions of ${LEVEL_NAMES[level]}.`} It is written short here; send yours as JSON, with the same fields and no more: Syntax gives the ids.\n\n${example.pages.filter(({ kind }) => kinds.get(kind) && (kind !== 'solve-clues' || planInEnglish(plan))).map(({ kind, before, input }) => shownPage(kind, input, before)).join('\n')}`,
    ...(next ? [`# Write this now\n\n${briefOf(plan, next, (course?.lessons.length ?? 0) + 1, whole, kinds)}${somethingToMake(kinds) && !standsAlone(next, kinds) ? `\n\nAt most three of its pages pick from a list. On the others the answer is ${howAnswered(kinds)}. Lessons beside each other open and end on different kinds.` : ''}${ownEnding(plan, next, kinds) && `\n\n${ownEnding(plan, next, kinds)}`}`] : []),
  ].join('\n\n')
}

/** So that lessons do not all open and end alike. Said beforehand: said afterwards, it cost a page sent again. */
const otherEnds = (last: LessonDoc | undefined) => {
  const [first, end] = [last?.pages[0]?.kind, last?.pages.at(-1)?.kind]
  return first && end ? `Last time it opened on ${first} and ended on ${end}: this one ${first === end ? 'does neither' : 'opens and ends on others'}. ` : ''
}

/** In the answer to every planned lesson but the last. */
const GO_ON = 'Write the next one now, without stopping, with write_lesson.'
/** Whether that answer asks for another lesson. An older MCP or server never meets a field it does not know. */
export const asksForNext = (text: unknown): boolean => String(text).includes(GO_ON)

/** What to do after a lesson is saved: the next one, or the last look. */
export function afterLesson(plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'>, offers: Offers = ALL_OFFERED): string {
  const next = nextLesson(plan, course)
  const made = course.lessons
  if (next) {
    const ending = ownEnding(plan, next, offers)
    return `${madeOf(plan, course)} lessons made. ${GO_ON}\n\n${briefOf(plan, next, made.length + 1, false, offers)}\n\nThe first page needs what they learned last, and does not tell it again. ${somethingToMake(offers) && !standsAlone(next, offers) ? `${otherEnds(made.at(-1))}At most three pages pick. ` : ''}${ending && `\n\n${ending}`}`
  }
  return [
    `Every planned lesson is made. The courseId is "${courseId}".`,
    wordsFor(part('Look back'), offers),
    ...(plan.later.length ? [`The next parts are: ${plan.later.join('; ')}. If they want one, call plan_course with this courseId.`] : []),
  ].join('\n\n')
}
