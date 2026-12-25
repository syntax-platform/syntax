// A course an AI makes is planned before it is written. ChatGPT is not made to read a server's skills, and most apps
// show their AI only the first lines of its instructions; what every AI does read is the answer to its own call. So
// the ways of teaching are handed out in answers, at the moment each is needed: how the subject is taught, before the
// plan; how a page is written, before the first lesson; what comes next, after each one.
import { z } from 'zod'
import { REFERENCES, SKILLS, SUBJECT_NOTES } from './directions.js'
import { craftFixes, isCrowdedName, NUMBERED, sameWay } from './craft.js'
import type { CourseDoc, LessonDoc, PageDoc } from './doc.js'
import { EXAMPLE_LESSONS } from './example-lessons.js'
import { poorToTry, slidesTo } from './kinds/change-and-see.js'
import { mendedPuzzle, withoutClues } from './kinds/solve-clues.js'
import type { KindRegistry } from './kinds.js'
import { courseNameProblem } from './names.js'
import { lookFor, PICTURE_ASK, pictureFor } from './pictures.js'
import { valuesIn } from './parts/write-code/declaration.js'
import type { Problem } from './problems.js'
import { proseOf, saidIn, wordCount } from './said.js'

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
/** The most words on a page that only tells, in a new lesson. The best courses use about 35, and that is what an AI is
 *  asked for; a few over is not worth sending a page again. */
const TELLING_WORDS = 60
const LESSON_WORDS = 520
/** The most words on a page that asks, choices included. Beside the best courses ours had 40 where theirs have 9, so an
 *  AI is asked for under 40; a few over is not worth sending again. A source or a passage takes more. */
const askingWords = (subject: Teaching) => (subject === 'history' || subject === 'writing' ? 74 : 62)

export const PlannedWord = z.object({ word: z.string().trim().min(1).max(60), means: z.string().trim().min(1).max(240) })
export type PlannedWord = z.infer<typeof PlannedWord>
export const PlannedLesson = z.object({
  name: z.string().trim().min(1).max(80),
  can: z.string().trim().min(1).max(200).describe('One thing they can do after it: "predict what a loop prints".'),
  teach: z.string().trim().min(1).max(600).describe('What they try first, what they notice, then its name.'),
  by: z.string().trim().max(300).optional().describe('Required. The page they find it out on, its kind first: "change-and-see: add bulbs until the light is too dim to read by".'),
  words: z.array(PlannedWord).max(12).default([]).describe('New words it needs, with plain meanings.'),
  trap: z.string().trim().max(240).optional().describe('Required. The usual mistake, and the answer it gives.'),
  source: z.string().trim().max(300).optional().describe('The page you read for it.'),
})
export const PlanInput = z.object({
  subject: z.enum(SUBJECT_KEYS),
  topic: z.string().trim().min(1).max(80).describe('Like "Java".'),
  learner: z.string().trim().min(1).max(300).describe('Who it is for, and what they know already.'),
  request: z.enum(['ready', 'open', 'school']).optional().describe('ready: they said what they want from it or how much they know, or you asked already, or they want to begin. open: a bare subject and nothing else. school: for a test, class or assignment, and you have not asked for the task sheet.'),
  key: z.string().max(40).optional().describe('From the first answer. Sent with name, picture, goal and lessons.'),
  name: z.string().trim().min(1).max(80).optional(),
  picture: z.array(z.string().trim().min(1).max(60)).max(8).optional(),
  goal: z.string().trim().min(20).max(280).optional().describe('What they can do at the end.'),
  knows: z.array(z.string().max(60)).max(40).optional().describe('Special words this learner uses already.'),
  lessons: z.array(PlannedLesson).optional(),
  later: z.array(z.string().max(80)).max(12).optional().describe('Parts to make afterwards, by name.'),
})
export type PlanInput = z.infer<typeof PlanInput>

export interface Plan {
  subject: Teaching
  topic: string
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
 *  is fair at any time, so only the ones on the subject's own list wait. */
const waitsItsTurn = (subject: Teaching, word: string) => subject !== 'language' && specialOf(subject).includes(word.toLowerCase())

/** One part of the skill, by its heading, so that an AI is given each at the moment it is needed. */
function part(name: 'Ask' | 'Plan' | 'Write' | 'Look back'): string {
  const found = SKILLS[0]!.body.split(/^(?=## )/m).find(one => one.startsWith(`## ${name}\n`))
  if (!found) throw new Error(`The skill has no part called "${name}".`)
  return found.trim()
}
/** The lessons of a topic in a good order, for the topics asked for most. */
export function orderFor(subject: Teaching, topic: string): string | undefined {
  const own = REFERENCES.filter(one => one.subject === subject)
  // A language nobody wrote an order for still starts with the same first phrases.
  return (own.find(one => one.when && new RegExp(one.when, 'i').test(topic)) ?? own.find(one => !one.when))?.text
}

/** Shows that the answer with the teaching in it was seen. It changes when the teaching does. */
export function keyOf(subject: Teaching): string {
  let hash = 5381
  for (const char of SUBJECT_NOTES[subject]! + part('Plan')) hash = (Math.imul(hash, 33) ^ char.codePointAt(0)!) >>> 0
  return `${subject}-${hash.toString(36).slice(-4)}`
}

const EXAMPLE = {
  name: 'Change the Price', can: 'change a stored price and say what prints',
  teach: 'the till prints the price twice, with a new value stored in between; they notice only the later print changed; that is changing a variable',
  by: 'keypad: work out what the second print shows',
  words: [{ word: 'variable', means: 'a name for a value the program keeps' }], trap: 'thinking the first print changes too, and answering 9 and 9',
}

/** The pages a lesson of each subject can turn on, for its plan. */
const LEARNED_BY: Record<Teaching, string> = {
  code: 'keypad (what does it print), fill-gaps (finish the line), put-in-order (build the program), choose-one (what does the screen show)',
  language: 'fill-gaps (say it), match-pairs (tell them apart), put-in-order (build the talk)',
  maths: 'change-and-see (set amounts until a result is right; Syntax works it out), plot (move a line or a point), solve-clues (logic: work out an order from clues), keypad, build-from-tiles',
  science: 'change-and-see (set things up and watch what happens; Syntax works it out from your formula, and draws circuits), solve-clues (work an order out from evidence), plot, keypad, put-in-order',
  history: 'put-in-order (what led to what), solve-clues (work it out from evidence), choose-one (decide as they had to), fill-gaps',
  writing: 'fill-gaps (finish the sentence), put-in-order (build the paragraph), match-pairs, choose-one (which one works)',
  other: 'change-and-see (set things up and watch what happens; Syntax works it out from your formula), solve-clues (work out an order or a match), put-in-order, keypad, match-pairs',
}
/** Pages on which something moves under the learner's hand. Where a subject is about how things behave, half its lessons turn on one. */
const MOVING = ['change-and-see', 'plot', 'solve-clues']
const BEHAVES: readonly Teaching[] = ['science', 'maths']
/** The kind of page a plan says a lesson is learned by, when it names one there is. */
const learnedBy = (lesson: { by?: string } | undefined) => {
  const kind = /^[a-z]+(?:-[a-z]+)*/.exec(lesson?.by ?? '')?.[0]
  return kind && kind in USEFUL && kind !== 'text' ? kind : undefined
}

/** The answer when the request leaves open what would change the course. It holds no teaching, so there is nothing to
 *  go on with but the question; "ready" always goes on, so nobody is asked twice or kept from beginning. */
export const askFirst = () => [
  'Nothing is planned yet. If the person has answered a question of yours in this chat, do not ask again: call plan_course now with subject, topic, learner and request "ready", and no lessons yet. If not, ask them first.',
  part('Ask'),
  'When they have replied, call plan_course again with request "ready", what they said in "learner", and no lessons yet.',
].join('\n\n')

/** How a course is planned, and what to send. An older caller says nothing about the request, so it is told when to ask. */
export function howToPlan({ subject, topic, request }: Pick<PlanInput, 'subject' | 'topic' | 'request'>): string {
  if (request === 'open' || request === 'school') return askFirst()
  const order = orderFor(subject, topic)
  return [
    `Nothing is saved yet. Read this, then call plan_course again with key "${keyOf(subject)}", name, picture, goal and lessons.`,
    ...(request ? [] : [part('Ask')]),
    part('Plan'),
    `## This subject\n\n${SUBJECT_NOTES[subject]}`,
    ...(order ? [`${order}\n\nMake one part now and name the others in "later". Follow this order unless the learner needs another.`] : []),
    `The pages it can be learned by: ${LEARNED_BY[subject]}.${BEHAVES.includes(subject) ? ' Half the lessons or more turn on change-and-see, plot or solve-clues.' : ''}`,
    `The course's "name": 2 to 5 words that make them want to know, "How Tides Follow the Moon", not "Tides from Scratch" or "Tides: Build a Chart".\n"picture": ${PICTURE_ASK}`,
    `One lesson of a plan looks like this:\n${asWritten(EXAMPLE)}`,
  ].join('\n\n')
}

export const slug = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '')

const EMPTY_NAME = /^(?:(?:course )?(?:introduction|intro|overview|conclusion|summary|recap|review|basics|getting started|welcome|wrap[- ]?up)(?: (?:to|of)\b.*)?|why learn .*|about (?:this|the) course)$/i
const CANNOT_WATCH = /^(?:understand|know|learn|be (?:aware|familiar)|appreciate|get to know|explore|discover|study|see what)\b/i

export const planFixes = {
  'plan-too-long': `Keep the first ${PLAN_LESSONS} at most, and name the rest in "later". You can plan the next part when this one is made.`,
  'plan-empty': 'Send "name", "goal" and "lessons", as the first answer showed.',
  'plan-name': 'Name what they will find out or be able to do, in 2 to 5 words: "How Tides Follow the Moon".',
  'plan-picture': 'Send five other things, each an everyday object in one or two words, like "gold anchor" or "red kettle".',
  'plan-empty-lesson': 'Leave it out, or name it after what the learner does in it. The first lesson already teaches something.',
  'plan-cannot-watch': 'Start with something you could watch them do: predict, build, find, solve, order, say, explain, choose.',
  'plan-crowded': `Split it. A lesson explains one thing and at most ${WORDS_A_LESSON} new words.`,
  'plan-no-trap': 'Send "trap": what people usually get wrong here, and the answer it gives them.',
  'plan-no-page': 'Send "by": the kind of page they find it out on, and what they do there.',
  'plan-nothing-moves': 'Give more lessons a "by" where they set something up and see what comes of it: "change-and-see: ...", with what they set and what they are after. In a course on puzzles that page is "solve-clues: ...".',
  'plan-crowded-name': 'Name what happens in it, one thing: "Stop One Early". If it holds several subjects, make each its own lesson.',
  'plan-same-name': 'Give each lesson a name of its own.',
} as const
type PlanCode = keyof typeof planFixes

const has = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?(?![\\p{L}\\p{N}])`, 'iu').test(text)

/** The plan ready to keep, or everything wrong with it. `taken`: ids of lessons the course already has. */
export function checkPlan(input: PlanInput, taken: readonly { id: string; name: string }[] = [], known: readonly string[] = []): { ok: true; plan: Plan } | { ok: false; problems: Problem[] } {
  const problems: Problem[] = []
  const add = (at: string, code: PlanCode, message: string) => void problems.push({ at, code, message, fix: planFixes[code] })
  const lessons = input.lessons ?? []
  if (!input.name || !input.goal || !lessons.length) add('lessons', 'plan-empty', 'This plan has no name, goal or lessons.')
  if (lessons.length > PLAN_LESSONS) add('lessons', 'plan-too-long', `This plan has ${lessons.length} lessons.`)

  const poorName = input.name && !taken.length && courseNameProblem(input.name, input.topic)
  if (poorName) add('name', 'plan-name', poorName)
  if (input.picture?.length && !pictureFor([...input.picture, input.topic])) add('picture', 'plan-picture', `Syntax has none of these: ${input.picture.join(', ')}.`)

  const ids = new Set(taken.map(lesson => lesson.id))
  const names = new Set(taken.map(lesson => lesson.name.toLowerCase()))
  // Words of the everyday kind are taught in a language course, so only the special ones of other subjects wait their turn.
  const waits = input.subject !== 'language'
  const planned = lessons.map((sent, n) => {
    const lesson = { ...sent, name: sent.name.replace(NUMBERED, '') }
    if (isCrowdedName(lesson.name)) add(`lessons[${n}].name`, 'plan-crowded-name', `"${lesson.name}" is a list of subjects, not a lesson.`)
    const at = `lessons[${n}]`
    if (EMPTY_NAME.test(lesson.name)) add(`${at}.name`, 'plan-empty-lesson', `"${lesson.name}" teaches nothing yet.`)
    if (names.has(lesson.name.toLowerCase())) add(`${at}.name`, 'plan-same-name', `There is another lesson called "${lesson.name}".`)
    names.add(lesson.name.toLowerCase())
    if (CANNOT_WATCH.test(lesson.can)) add(`${at}.can`, 'plan-cannot-watch', `"${lesson.can}" cannot be seen happening.`)
    if (!lesson.trap) add(`${at}.trap`, 'plan-no-trap', `"${lesson.name}" does not say which mistake it catches.`)
    // An MCP from before cannot send it, and then no lesson has one.
    if (!lesson.by && lessons.some(one => one.by)) add(`${at}.by`, 'plan-no-page', `"${lesson.name}" does not say which page it is learned by.`)
    if (waits && lesson.words.length > WORDS_A_LESSON) add(`${at}.words`, 'plan-crowded', `"${lesson.name}" needs ${lesson.words.length} new words.`)
    let id = slug(lesson.name) || `lesson-${taken.length + n + 1}`
    for (let twin = 2; ids.has(id); twin++) id = `${slug(lesson.name).slice(0, 52)}-${twin}`
    ids.add(id)
    return { ...lesson, id }
  })
  const moving = lessons.filter(lesson => MOVING.includes(learnedBy(lesson) ?? '')).length
  if (BEHAVES.includes(input.subject) && lessons.some(one => one.by) && moving < Math.floor(lessons.length / 2)) add('lessons', 'plan-nothing-moves', `In ${moving} of ${lessons.length} lessons the learner sets something up and sees what happens, and half is the least.`)
  if (problems.length) return { ok: false, problems }
  return {
    ok: true,
    plan: {
      subject: input.subject, topic: input.topic, learner: input.learner, name: input.name!, ...(input.picture ? { picture: input.picture } : {}), goal: input.goal!,
      knows: [...new Set([...known, ...input.knows ?? []])], later: input.later ?? [], lessons: planned,
    },
  }
}

/** The course a plan starts, before its first lesson is written. */
export const courseOf = (plan: Plan, lessons: LessonDoc[]) => ({
  id: slug(plan.name) || 'course', name: plan.name, description: plan.goal, ...lookFor([...plan.picture ?? [], plan.topic], plan.name),
  subject: SUBJECT_NAMES[plan.subject] === 'Other' ? plan.topic.slice(0, 40) : SUBJECT_NAMES[plan.subject], lessons,
})

/** The first planned lesson the course does not have. */
export const nextLesson = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  plan.lessons.find(lesson => !course?.lessons.some(made => made.id === lesson.id))

// What a weak AI gets wrong in the shape of a page although what it means is plain, put right instead of refused.
const SAME_FORM: Record<string, string> = { expression: 'any', simplified: 'any', factorised: 'factored', factorized: 'factored', integer: 'number' }
/** Where the people in a puzzle are made up, so its clues say who came first. */
const PUZZLES = /\b(?:logic|puzzles?|riddles?|clues?|deduction)\b/i
const KNOWS_WHY = new Set(['choose-one', 'choose-many', 'match-pairs', 'put-in-order', 'fill-gaps', 'change-and-see'])
/** Also names every page, so that one can be mended alone. */
export function tidyPages(pages: unknown, topic = ''): unknown {
  if (!Array.isArray(pages)) return pages
  const used = new Set(pages.map(page => page?.id).filter(id => typeof id === 'string'))
  return pages.map((page, n) => {
    if (!page || typeof page !== 'object') return page
    const tidy: Record<string, any> = { ...page }
    if (tidy.input && typeof tidy.input === 'object' && 'before' in tidy.input) {
      const { before, ...input } = tidy.input
      tidy.input = input
      tidy.before ??= before
    }
    if (tidy.before && !Array.isArray(tidy.before)) tidy.before = [tidy.before]
    if (Array.isArray(tidy.before)) tidy.before = tidy.before.map((part: unknown) => (typeof part === 'string' ? { text: part } : part))
    // An empty reply is one that was not written. The checks then say which mistakes have none.
    const { choices, mistakes, hint } = tidy.input ?? {}
    if (hint === '') { const { hint: _, ...input } = tidy.input; tidy.input = input }
    if (Array.isArray(choices)) tidy.input = { ...tidy.input, choices: choices.map(choice => { if (choice?.hint !== '') return choice; const { hint: _, ...rest } = choice; return rest }) }
    if (Array.isArray(mistakes) && (tidy.kind === 'keypad' || tidy.kind === 'fill-gaps')) {
      // A wrong tile is "put" and a wrong number is "entry", and the two are easily swapped.
      const [name, other] = tidy.kind === 'keypad' ? ['entry', 'put'] : ['put', 'entry']
      const named = mistakes.filter(mistake => mistake && typeof mistake === 'object').map(({ [other]: swapped, ...mistake }) => (swapped === undefined || mistake[name] !== undefined ? mistake : { ...mistake, [name]: swapped }))
      // Nobody types a sum on a pad for numbers, so a reply to one would never be seen.
      const typed = tidy.kind === 'keypad' && tidy.input.form === 'number' ? named.filter(mistake => !/[+*×÷]/.test(String(mistake.entry))) : named
      tidy.input = { ...tidy.input, mistakes: typed.filter(mistake => mistake.say !== '' && mistake[name] !== '') }
    }
    // The reason has another name on a page that asks for a number, and the two are easily swapped.
    if (tidy.kind === 'keypad' && tidy.input?.why !== undefined) { const { why, ...input } = tidy.input; tidy.input = { whyRight: why, ...input } }
    if (tidy.kind !== 'keypad' && KNOWS_WHY.has(tidy.kind) && tidy.input?.whyRight !== undefined) { const { whyRight, ...input } = tidy.input; tidy.input = { why: whyRight, ...input } }
    // Syntax can work clues out, so nobody is asked to send them again.
    if (tidy.kind === 'solve-clues' && Array.isArray(tidy.input?.things) && Array.isArray(tidy.input.places)) {
      const mended = mendedPuzzle(tidy.input, PUZZLES.test(topic))
      const { prompt } = tidy.input
      if (mended) tidy.input = { ...tidy.input, ...mended, ...(typeof prompt === 'string' ? { prompt: withoutClues(prompt, tidy.input, true) || 'Put each one in its place.' } : {}) }
      const above = Array.isArray(tidy.before) ? tidy.before.map(part => (typeof part?.text === 'string' ? { text: withoutClues(part.text, tidy.input, !!mended) } : part)).filter(part => part?.text !== '') : []
      if (above.length) tidy.before = above
      else delete tidy.before
    }
    // A tile that is also an answer is there already.
    if (tidy.kind === 'fill-gaps' && Array.isArray(tidy.input?.answers) && Array.isArray(tidy.input.extra)) {
      tidy.input = { ...tidy.input, extra: tidy.input.extra.filter((tile: unknown) => !tidy.input.answers.includes(tile)) }
    }
    const form = tidy.kind === 'keypad' && tidy.input?.form
    if (form in SAME_FORM) tidy.input = { ...tidy.input, form: SAME_FORM[form] }
    if (typeof tidy.id !== 'string') {
      let id = `${slug(String(tidy.kind ?? 'page'))}-${n + 1}`
      while (used.has(id)) id += 'a'
      used.add(id)
      tidy.id = id
    }
    return tidy
  })
}

/** Says which clues Syntax changed: another page may speak of them. */
export function cluesMended(sent: readonly unknown[], pages: readonly PageDoc[]): string | undefined {
  const puzzle = (page: unknown) => { const { kind, input } = (page ?? {}) as { kind?: string; input?: { things?: string[]; clues?: string[] } }; return kind === 'solve-clues' && input ? { order: input.things ?? [], clues: input.clues ?? [] } : null }
  const changed = pages.flatMap((page, n) => {
    const [now, was] = [puzzle(page), puzzle(sent[n])]
    return !now || JSON.stringify(now) === JSON.stringify(was) ? [] : [`${page.id} is now ${now.order.join(', ')}, by ${now.clues.map(clue => `"${clue}"`).join(', ')}`]
  })
  return changed.length ? `Saved. Syntax worked these puzzles out, so that one order is right: ${changed.join('; ')}. If another page says something else about one, mend it with edit_course.` : undefined
}

type Draft = NonNullable<Plan['drafts']>[string]
/** The whole lesson, when only what changed since its refusal was sent: each page says "at", its number in the refusal,
 *  and brings the fields that differ. `fix` when it is not plain which pages are meant. */
export function mendPages(draft: Draft | undefined, sent: readonly unknown[]): { pages: unknown[]; mended: boolean } | { fix: string } {
  const changes = sent.map(page => {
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
  if (!changes.every(({ n = -1 }) => n >= 0 && n in draft.pages)) {
    if (!changes.some(({ said }) => said) && sent.length * 2 > draft.pages.length) return whole
    return { fix: `Say which page each of these is, with "at", a number from 0 to ${draft.pages.length - 1}. Or send the whole lesson without it.` }
  }
  const byNumber = new Map(changes.map(({ n, page }) => [n, page as Record<string, any>]))
  const pages = draft.pages.flatMap((page, n) => {
    const change = byNumber.get(n)
    if (!change) return [page]
    if (change.drop) return []
    return [change.kind && change.kind !== page.kind ? change : { ...page, ...change, input: { ...page.input as object, ...change.input } }]
  })
  return { pages, mended: true }
}

/** The pages that problems name, by number. */
export const pagesNamed = (problems: readonly { at: string }[]) => [...new Set(problems.flatMap(({ at }) => /^pages\[(\d+)\]/.exec(at)?.[1] ?? []))].map(Number)

/** What to send after a refusal. A weak AI counts pages from 1, so the number is given as it must be sent. */
export function howToMend(problems: readonly { at: string }[]): string {
  const numbers = pagesNamed(problems)
  const which = numbers.length ? `, each with its number: ${numbers.map(n => `"at": ${n}`).join(', ')}` : ', each with "at": its number, counted from 0'
  return `Your other pages are kept. Call write_lesson again with only the pages that change${which}. The first page is 0. In "input" send only the fields that change; the rest is kept. "drop": true takes a page out. ${problems.some(({ at }) => at === 'pages') ? 'Send the whole lesson only to add pages.' : 'Do not send the other pages again.'}`
}

export const lessonFixes = {
  'lesson-short': `Let them try it two or three times, name it, then have them use it a step harder each time. ${LESSON_PAGES.least} to ${LESSON_PAGES.most} pages.`,
  'ends-telling': 'End on a question: a new case where the usual mistake gives a tempting answer. The last thing said goes in its "why".',
  'telling-long': `Say in 40 words what they just did and what it is called. Examples go in the "before" of a question.`,
  'lesson-long': 'Cut what the next lesson does not need, or plan a second lesson for the rest with plan_course.',
  'word-unexplained': 'Say it in everyday words, or explain it on this page and send it in "words" with its meaning.',
  'word-asked-first': 'Ask it without that word, and name it on the text page after. Or say what it means in this page\'s "before".',
  'only-picks': 'Turn one or two of the questions into fill-gaps, so the learner writes part of it from tiles.',
  'mostly-picks': 'Send this page whole as another kind, on which the learner makes the answer: keypad for a number, fill-gaps for words or code, match-pairs, put-in-order where each needs the one before, change-and-see for something they set up.',
  'not-learned-by': 'Make page 1 or 2 that page, sent whole with its "kind". The learner finds the idea out on it, before the text page names it.',
  'same-start': 'Open on another kind: something to set up, a number to work out, an order to find.',
  'same-end': 'Send the last page whole as another kind, on which the learner types, sets or builds the answer. The usual mistake must still lead to a wrong one.',
  'asks-meanings': 'Put a case on the left and what comes of it on the right: "The wire is cut" and "The bulb goes out". The text page has said what the words mean.',
  'nothing-to-find': 'Add a second control, or make this one a number with a range, so there is something to work out.',
  'goal-unsaid': 'Ask for what the goal tests, with its number: "Make the bill exactly £60."',
  'not-drawn': 'Every control is a switch with only a name, and every lamp says which must be on. Send "controls": [{"name": "key"}, {"name": "wire"}], "results": [{"name": "bulb", "formula": "key and wire"}], "goal": "bulb". For amounts, take "circuit" out.',
  'slides-again': 'Add "cover": true to this page: the results stay hidden until Check, so the learner has to work it out.',
  'copies-number': 'Keep one such page. Make this one a number to work out: ask for the total, for what is left, or for what it is after something changes.',
  'not-asked-for': 'Put the exact words or value in the prompt, in backticks. Or take them out of the test.',
  'one-case': 'Put the values in "above", one line each, such as let age = 8, or age = 8 in Python. Give one test for each case: {"prints": "Child"} and {"when": {"age": 30}, "prints": "Adult"}. A Python program that asks gets a test for each thing typed: {"types": ["Paris"], "prints": "Yes!"}.',
  'yes-or-no': 'Give the formula of something real that changes: a price, a current, a time. A lamp that is on or off is a test by itself: key and wire. For clues, an order or a match use solve-clues.',
  'told-not-held': 'Take that control out and write its number in the formula. Or leave its number out of the question, so the learner finds it.',
  'idle-line': 'Take that line out: every line has to matter, and only one order may be right.',
  'which-first': 'Show in "before" exactly what the screen shows, line by line. Or take out the line nobody asked for; for two lines use fill-gaps.',
  'orders-steps': 'Have them do it instead: give a case and ask for the answer of one step (keypad, fill-gaps), or for the whole thing. put-in-order is for what makes the next thing happen.',
  'pairs-overlap': 'Make each right side true of its own left side only, or change one of the cases.',
  'few-clues': 'Use 4 things or more, and clues that settle nothing alone: "is not next to", "is 2nd or 3rd".',
  'asking-long': 'Cut the scene to what the question needs, the question to ten words and each choice to a few.',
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
/** Forms of one word: "compile" was explained, so "compiled" and "compiler" are fair. */
const root = (word: string) => word.toLowerCase().replace(/(?:isation|ization|ations?|ations|ism|ist|ised|ized|ise|ize|ing|ed|er|es|s|e|y|ion)$/, '')

/** The words beside a word, so that it is found among the question, the scene and the choices. */
function around(said: string, word: string): string {
  const line = said.split('\n').find(one => has(one, word)) ?? word
  const at = line.toLowerCase().indexOf(word.toLowerCase())
  return `"${line.slice(Math.max(0, at - 25), at + word.length + 25).trim()}"`
}

/** The pages where a learner writes some of it. Subjects not named here have other ways to be done by hand. */
const MAKES: Partial<Record<Teaching, readonly string[]>> = { code: ['fill-gaps', 'write-code'], language: ['fill-gaps'] }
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

const explains = (page: PageDoc) => page.kind === 'text' || page.kind === 'read-code' || !!page.before?.some(part => 'text' in part)

/** What Syntax sees in a new lesson that only the plan can show: words nobody explained, and lessons that all go the same way. */
export function lessonProblems(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, lesson: LessonDoc, extra: readonly PlannedWord[] = []): Problem[] {
  const problems: Problem[] = []
  const add = (page: number | null, code: LessonCode, message: string) => void problems.push({ at: page === null ? 'pages' : `pages[${page}]`, code, message, fix: lessonFixes[code] })
  const at = plan.lessons.findIndex(one => one.id === lesson.id)
  const own = plan.lessons[at]
  const { pages } = lesson

  if (pages.length < LESSON_PAGES.least) add(null, 'lesson-short', `This lesson has ${pages.length} pages.`)
  if (pages.length > LESSON_PAGES.most) add(null, 'lesson-long', `This lesson has ${pages.length} pages.`)
  else {
    const words = pages.reduce((sum, page) => sum + wordCount(saidIn(page)), 0)
    if (words > LESSON_WORDS) add(null, 'lesson-long', `This lesson is ${words} words to read, and ${LESSON_WORDS} is the most.`)
  }

  if (pages.length > 1 && pages.at(-1)!.kind === 'text') add(pages.length - 1, 'ends-telling', 'The lesson ends by telling, so nobody knows whether the learner can do it.')
  const same = sameWay(course?.lessons ?? [], lesson)
  if (same) add(null, 'one-mould', same)
  pages.forEach((page, n) => {
    const words = page.kind === 'text' ? wordCount(saidIn(page)) : 0
    if (words > TELLING_WORDS) add(n, 'telling-long', `This page tells ${words} words, and ${TELLING_WORDS} is the most.`)
    const asks = page.kind === 'text' || page.kind === 'read-code' ? 0 : wordCount(saidIn(page))
    if (asks > askingWords(plan.subject)) add(n, 'asking-long', `This page is ${asks} words to read, and ${askingWords(plan.subject)} is the most.`)
  })

  const asked = pages.filter(page => page.kind !== 'text' && page.kind !== 'read-code')
  const picks = asked.filter(page => page.kind === 'choose-one' || page.kind === 'choose-many')
  // Half, rounded up. The pages to change are named, so that the others need not be sent again: the first one opens the
  // lesson and the last one holds the trap, which a choice does well.
  const most = Math.ceil(asked.length / 2)
  const middle = [...picks.filter(page => page !== asked[0] && page !== asked.at(-1)), ...picks.filter(page => page === asked[0] || page === asked.at(-1))]
  if (asked.length >= 4 && picks.length > most) for (const page of middle.slice(0, picks.length - most)) add(pages.indexOf(page), 'mostly-picks', `The learner picks from a list on ${picks.length} of ${asked.length} questions, and ${most} is the most.`)

  // One that was sent and could not be put right may be given up, so nobody is held at a page they cannot make.
  const by = learnedBy(own)
  const used = (kind: string) => pages.some(page => page.kind === kind) || plan.drafts?.[lesson.id]?.pages.some(page => page.kind === kind)
  if (by && !used(by)) add(null, 'not-learned-by', `The plan says this is learned by "${own!.by}", and no page is ${by}.`)
  const before = course?.lessons.slice(-2) ?? []
  const picksAt = (one: LessonDoc, end: 0 | -1) => ['choose-one', 'choose-many'].includes(one.pages.at(end)?.kind ?? '')
  if (before.length === 2) {
    if ([...before, lesson].every(one => picksAt(one, 0))) add(0, 'same-start', 'The two lessons before this one opened on a choice too.')
    if ([...before, lesson].every(one => picksAt(one, -1))) add(pages.length - 1, 'same-end', 'The two lessons before this one ended on a choice too.')
  }
  if (plan.subject !== 'language') pages.forEach((page, n) => {
    if (page.kind === 'match-pairs' && MEANINGS.test(String((page.input as { prompt?: string }).prompt))) add(n, 'asks-meanings', 'This asks which words go with which meaning, and nobody has to think about the thing itself.')
  })
  pages.forEach((page, n) => page.kind === 'change-and-see' && poorToTry(page.input).forEach(({ code, message }) => add(n, code, message)))
  pages.forEach((page, n) => page.kind === 'write-code' && triesOneCase(page.input) && add(n, 'one-case', 'Every test runs the program with the same values, so printing the answer passes without working it out.'))
  pages.forEach((page, n) => {
    const unsaid = page.kind === 'write-code' ? notAskedFor(page) : null
    if (unsaid) add(n, 'not-asked-for', `A test wants "${unsaid}", and the learner is never told so.`)
  })
  const copied = pages.filter(copiesNumber)
  for (const page of copied.slice(1)) add(pages.indexOf(page), 'copies-number', `The answer stands on the page already, as on page ${pages.indexOf(copied[0]!) + 1}, so the learner copies it.`)
  const slides = pages.filter(page => page.kind === 'change-and-see' && slidesTo(page.input))
  for (const page of slides.slice(1)) if (!(page.input as { cover?: boolean }).cover) add(pages.indexOf(page), 'slides-again', `The learner slides until the number fits, as on page ${pages.indexOf(slides[0]!) + 1}, and works nothing out.`)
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
  if (makes && !pages.some(page => makes.includes(page.kind))) add(null, 'only-picks', `The learner picks and sorts in this lesson, and never writes any ${plan.subject === 'code' ? 'code' : 'words'} themselves.`)
  pages.forEach((page, n) => {
    const seen = page.kind === 'plot' || page.before?.some(part => 'figure' in part) || (page.input as { figure?: unknown })?.figure
    const told = !seen && PICTURED.exec(proseOf(saidIn(page)))
    if (told) add(n, 'nothing-to-see', `This says "${told[0]}", and there is nothing to look at on the page.`)
  })

  const met = [...plan.lessons.slice(0, at).flatMap(one => one.words), ...own?.words ?? [], ...extra].map(one => one.word)
  const fine = [...met, ...plan.knows, plan.topic]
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
    for (const { word, lesson: name } of later) if (has(said, word)) flag(n, word, `"${word}" is not explained until "${name}". It stands in ${around(said, word)}.`)
    for (const word of special) if (has(said, word)) flag(n, word, `"${word}" is used in ${around(said, word)}, and nothing has said what it means.`)
  })

  // A new word is shown and explained before a page asks for it.
  for (const { word } of [...own?.words ?? [], ...extra]) {
    const uses = pages.map(page => has(saidIn(page), word))
    const first = uses.indexOf(true)
    if (first >= 0 && !explains(pages[first]!)) add(first, 'word-asked-first', `This asks about "${word}" before anything has explained it.`)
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
  prompt: 'You are at a café. Ask for a coffee, please.', text: '___ un café, ___.',
  answers: ['Quisiera', 'por favor'], extra: ['Gracias', 'Buenos días'],
  mistakes: [{ put: 'Gracias', say: '"Gracias" is what you say once you have it.' }, { put: 'Buenos días', say: 'That is how you greet someone. Which words ask for something?' }],
  why: '"Quisiera" is "I would like", the polite way to ask.',
}

/** The reason stands before the answer, so that an AI that copies the order works the answer out before it settles on one. */
function reasonFirst(input: Record<string, unknown>) {
  const { worked: _, prompt, why, whyRight, ...rest } = input
  return { ...(prompt ? { prompt } : {}), ...(why ? { why } : {}), ...(whyRight ? { whyRight } : {}), ...rest }
}

/** Written as in a program, with bare names and single quotes. An answer travels as JSON, where every double quote takes
 *  two signs, and this is the longest thing an AI reads. */
export function asWritten(value: unknown): string {
  if (typeof value === 'string') return value.includes("'") ? JSON.stringify(value) : `'${JSON.stringify(value).slice(1, -1).replaceAll('\\"', '"')}'`
  if (Array.isArray(value)) return `[${value.map(asWritten).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([name, one]) => `${/^\w+$/.test(name) ? name : `'${name}'`}:${asWritten(one)}`).join(',')}}`
  return String(value)
}

const USEFUL: Record<string, string> = {
  text: 'to name what they just did', 'choose-one': 'to predict or judge', 'choose-many': 'to find everything that fits', 'match-pairs': 'to tell similar things apart, 3 pairs or more, every right side different',
  'put-in-order': 'for lines of code or causes, where each needs the one before it, 3 or more, none to spare. The same line may come twice, as when a value is shown, changed and shown again. Never a ranking, never steps that also work in another order',
  'fill-gaps': 'to write part of a line of code or a sentence', keypad: 'to work out a number or an expression', 'build-from-tiles': 'to build a line of maths',
  'change-and-see': `to try out a circuit, a price, a force. Syntax works out the answer. A control with only a name is a switch, {name: 'gas', choices: ['Oxygen', 'Neon']} tested as gas = 'Oxygen'. Names are one_word, labels are read. Formulas: + - * / ^ = != < > and or not if(test, this, that) sqrt min(a, b, c) sin(angle * pi / 180). Goals may be most(profit), least(cost). What follows is a result: customers = 100 - price / 2. The first one in a lesson shows its results as they slide; the later ones have cover: true, which hides them until Check. No numbers in why`,
  'solve-clues': 'to work out an order or a match. things stand in the right order; Syntax mixes them. Send the one or two true clues this page is about: Syntax adds more until one answer is left, so never solve or test it yourself. Clues say: is not, is 1st or 2nd, before, just before, next to, not next to. Each has other names and clues than the last',
  plot: 'to move something and see what changes', 'read-code': 'to walk through a program note by note', 'write-code': 'to write and run Python, JavaScript or TypeScript. when runs the same program with another value from above, so every branch is tested. Test a function with {run: "double(4)", gives: 8} instead',
}
/** Kinds that would be the wrong tool for a subject. */
const LEAVE_OUT: Partial<Record<Teaching, string[]>> = {
  code: ['plot', 'build-from-tiles', 'solve-clues'], maths: ['read-code', 'write-code', 'put-in-order'], science: ['read-code', 'write-code', 'build-from-tiles'],
  language: ['plot', 'build-from-tiles', 'read-code', 'write-code', 'change-and-see', 'solve-clues'], history: ['plot', 'build-from-tiles', 'read-code', 'write-code'],
  writing: ['plot', 'build-from-tiles', 'read-code', 'write-code', 'keypad', 'change-and-see', 'solve-clues'], other: ['build-from-tiles', 'read-code', 'write-code'],
}
/** Kinds with a long example that few lessons need. They are named, and read_kind has the rest. */
const LOOKED_UP: Partial<Record<Teaching, string[]>> = { code: ['read-code'], other: ['plot'], science: ['plot'], history: ['change-and-see'] }
/** A circuit is drawn from its formulas, which nobody guesses from a page about something else. */
const CIRCUITS = /circuit|electric|voltage|\bohm/i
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
const ownEnding = (plan: Plan, next: Plan['lessons'][number]): string => {
  if (next !== plan.lessons.at(-1)) return ''
  const [own, needs] = plan.subject !== 'code' ? [] : /python/i.test(plan.topic) ? [OWN_QUIZ, '`input()` and `if`'] : /\bhtml|web ?(?:page|site)/i.test(plan.topic) ? [OWN_SITE, 'those tags'] : []
  return own ? `This is the last lesson, so its last page is one of the learner's own. If they have met ${needs}, send this page as it stands, after they have mended or built the whole thing once:\n${asWritten({ kind: 'write-code', input: reasonFirst(own) })}` : ''
}
const WRITES_SITE = 'to write a web page, HTML with its CSS in a <style>. The learner sees the page as they type. A test looks at it: find with text, has, count: 3, or style: {color: "brown"}. Every value a test wants stands in the prompt'
const PROGRAMS = /python|javascript|typescript|\b(?:js|ts|react|node)\b/i
const SITES = /\bhtml|\bcss\b|\bweb ?(?:page|site|dev)/i

/** The kinds of page. The whole lesson beneath shows most of them in use, so only the others bring an example. */
function kindsText(kinds: KindRegistry, { subject, topic }: Pick<Plan, 'subject' | 'topic'>): string {
  const shown = new Set(EXAMPLE_LESSONS[subject].pages.map(page => page.kind))
  return kinds.list().filter(({ kind }) => !LEAVE_OUT[subject]?.includes(kind) && (kind !== 'write-code' || PROGRAMS.test(topic) || SITES.test(topic))).map(({ kind, purpose, example }) => {
    const line = `- ${kind}: ${USEFUL[kind] ?? purpose}`
    if (kind === 'change-and-see' && CIRCUITS.test(topic)) return `${line}\n${CIRCUIT_PAGES.map(input => `  ${asWritten({ kind, input })}`).join('\n')}`
    if (kind === 'change-and-see' && CHANCES.test(topic)) return `${line}. play tries a chance out 20 times\n  ${asWritten({ kind, input: CHANCE_PAGE })}`
    if (kind === 'write-code' && !PROGRAMS.test(topic)) return `- ${kind}: ${WRITES_SITE}\n  ${asWritten({ kind, input: reasonFirst(SITE_PAGE) })}`
    if (kind === 'write-code') return `${line}\n  ${asWritten({ kind, input: reasonFirst(/python/i.test(topic) ? ASKING_PAGE : PROGRAM_PAGE) })}`
    if (shown.has(kind)) return line
    if (LOOKED_UP[subject]?.includes(kind)) return `${line}. Call read_kind before you use it`
    return `${line}\n  ${asWritten({ kind, input: reasonFirst(kind === 'fill-gaps' && subject !== 'code' ? SENTENCE : example as Record<string, unknown>) })}`
  }).join('\n')
}

/** What to write now. In the chat that made the plan it is short; in a new one it is all there is. */
const briefOf = (lesson: Plan['lessons'][number], number: number, whole: boolean) => [
  `Lesson ${number}, "${lesson.name}" (lessonId "${lesson.id}"). After it the learner can ${lesson.can.replace(/[.]$/, '')}.`,
  ...(whole ? [`The way in: ${lesson.teach.replace(/[.]$/, '')}.`] : []),
  ...(lesson.by ? [`They find it out on page 1 or 2: ${lesson.by.replace(/[.]$/, '')}.`] : []),
  ...(lesson.words.length ? [`New words: ${lesson.words.map(({ word, means }) => (whole ? `${word} (${means.replace(/[.]$/, '')})` : word)).join('; ')}.`] : []),
  ...(lesson.trap ? [`Catch this mistake: ${lesson.trap.replace(/[.]$/, '')}.`] : []),
  ...(lesson.source ? [`Read ${lesson.source} first, if you can open it, for the facts. Use your own words.`] : []),
].join('\n')

/** "3 of 8" */
const madeOf = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  `${plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)).length} of ${plan.lessons.length}`

const KEEP_GOING = 'Write the lessons one at a time with write_lesson, starting now. Do not stop, ask or report until the last is made; each one shows in Syntax as it is saved.'

/** The answer to a plan that was kept: how a page is written, and the first lesson. */
export const planKept = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry): string =>
  howToWrite(plan, course, kinds, `The plan is saved: "${plan.name}", ${plan.lessons.length} lessons, courseId "${courseId}". ${KEEP_GOING}`, false)

/** The answer in a new chat about a course whose plan is not finished: all it takes to write the next lesson. */
export const planGoesOn = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry): string =>
  howToWrite(plan, course, kinds, `This course has a plan: "${plan.name}", courseId "${courseId}", ${madeOf(plan, course)} lessons made. Go on with it now; there is nothing to read or plan again. ${KEEP_GOING} Only if the person wants other lessons than the ones left, call plan_course with this courseId, key "${keyOf(plan.subject)}", name, goal and the new lessons.`, true)

function howToWrite(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, kinds: KindRegistry, start: string, whole: boolean): string {
  const next = nextLesson(plan, course)
  const example = EXAMPLE_LESSONS[plan.subject]
  return [
    start,
    part('Write'),
    `# The kinds of page\n\n${kindsText(kinds, plan)}\n\nAbove any page that asks, "before" shows something. It stands beside "input", not inside it: [{text:'...'}], [{figure:{type:'code',language:'java',code:'...'}}] or [{figure:{type:'bars',title:'...',bars:[{label:'...',value:3}]}}].`,
    `# One whole lesson\n\nThis is how good a lesson should be. Take its shape and its care, not its words. It is written short here; send yours as JSON.\n\n${example.pages.map(({ kind, before, input }) => asWritten({ kind, ...(before ? { before } : {}), input: reasonFirst(input) })).join('\n')}`,
    ...(next ? [`# Write this now\n\n${briefOf(next, (course?.lessons.length ?? 0) + 1, whole)}\n\nAt most three of its pages pick from a list. On the others the answer is typed, built, set up or put in order.${ownEnding(plan, next) && `\n\n${ownEnding(plan, next)}`}`] : []),
  ].join('\n\n')
}

/** What to do after a lesson is saved: the next one, or the last look. */
export function afterLesson(plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'>): string {
  const next = nextLesson(plan, course)
  const made = course.lessons
  if (next) {
    const ending = ownEnding(plan, next)
    return `${madeOf(plan, course)} lessons made. Write the next one now, without stopping, with write_lesson.\n\n${briefOf(next, made.length + 1, false)}\n\nThe first page needs what they learned last, and does not tell it again. Then the way in from your plan. Another order of kinds than last time, another first and last page, at most three that pick.${ending && `\n\n${ending}`}`
  }
  return [
    `Every planned lesson is made. The courseId is "${courseId}".`,
    part('Look back'),
    ...(plan.later.length ? [`The next parts are: ${plan.later.join('; ')}. If they want one, call plan_course with this courseId.`] : []),
  ].join('\n\n')
}
