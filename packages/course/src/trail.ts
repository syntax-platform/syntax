// How a course was made: what the server keeps while an AI makes it (server/src/trail.ts), and the chain read from that:
// one line a page, with what it teaches, what it uses and where that was taught, and what was refused on the way.
import type { CourseDoc, LessonDoc } from './doc.js'
import type { OpCall } from './ops.js'
import type { Plan } from './plan.js'

export interface TrailProblem { at: string; message: string; fix?: string; code?: string }
type Loose = Record<string, unknown>

/** A page of a lesson as it was sent. Only the pages that differ from the try before are kept. */
export interface TriedPage {
  at: number
  page: Loose
  /** The AI's own, where Syntax read it another way. */
  sent?: unknown
}

export type TrailEvent =
  | { kind: 'asked'; asked?: string; subject?: string; topic?: string; level?: string; learner?: string; length?: string; experience?: string }
  | { kind: 'resumed'; lessonId: string | null }
  | { kind: 'plan-refused'; subject?: string; topic?: string; why: string; problems: TrailProblem[]; lessons: unknown[] }
  | { kind: 'plan'; plan: Omit<Plan, 'drafts'> }
  | {
    kind: 'lesson'; lessonId: string; end: 'refused' | 'second-look' | 'saved'
    /** How many pages the lesson had in this try. */
    count: number
    pages: TriedPage[]
    /** Syntax did not keep it, so the next try starts from the one before. */
    lost?: true
    why?: string
    problems?: TrailProblem[]
    /** What Syntax itself put right, in its own words. */
    notes?: string[]
    version?: number
  }
  | { kind: 'course-refused'; subject?: string; why: string; problems: TrailProblem[]; course: unknown }
  | { kind: 'edit-refused'; why: string; problems: TrailProblem[]; ops: unknown }
  | { kind: 'call-refused'; action: string; why: string }
  /** Nothing after it was kept: the record of this course is as long as one may be. */
  | { kind: 'full' }

export type TrailEntry = TrailEvent & {
  /** Milliseconds. */
  at: number
  /** The AI app, as it calls itself. None says which model it runs. */
  ai: string | null
  /** The version of what Syntax told it. */
  guidance: string | null
}

/** A change to the course once it was there, from the record of its changes. */
export interface TrailChange { version: number; at: number; kind: string; by: 'person' | 'ai' | 'cli'; summary: string | null; ops: OpCall[]; was: OpCall[] }

export interface Trail {
  courseId: string
  name: string
  asked: string | null
  plan: Omit<Plan, 'drafts'> | null
  entries: TrailEntry[]
  changes: TrailChange[]
}

/** The plan a course's file may hold beside the course (`"plan"`), for one written by hand. */
export interface FilePlan { knows?: string[]; from?: string; lessons: { id?: string; name?: string; steps?: unknown[] }[] }

/** A page named from outside: its lesson, and its number from 1. */
export interface PageRef { lesson: number; page: number }
export interface ChainUse { what: string; /** Where it was taught, `known` for what they came with, and null where no page before it teaches it. */ from: PageRef | 'known' | null }
export interface ChainChange { field: string; before: string | null; after: string | null }
export interface ChainStep { at: number; what: 'refused' | 'second-look' | 'changed' | 'added' | 'edited'; says: { problem: string; fix?: string }[]; changes: ChainChange[] }
export interface ChainPage {
  number: number
  /** A plan from before pages said what they teach has one sentence for each, and it stands here. */
  teaches: string | null
  /** How they meet it: shown, together or alone. */
  way: string | null
  /** What the plan has them do there. */
  does: string | null
  uses: ChainUse[]
  because: string | null
  /** What the page asks or tells, as it is now. */
  shows: string | null
  kind: string | null
  /** As it was first sent, field by field. */
  first: ChainChange[]
  story: ChainStep[]
}
export interface ChainLesson {
  id: string
  name: string
  can: string | null
  state: 'saved' | 'not-saved' | 'not-written'
  tries: { at: number; end: 'refused' | 'second-look' | 'saved'; why?: string }[]
  /** What was said of the lesson and of no page of it. */
  says: { at: number; problem: string; fix?: string }[]
  notes: string[]
  pages: ChainPage[]
}
export interface Chain {
  name: string
  asked: string | null
  ai: string[]
  guidance: string[]
  from: number | null
  to: number | null
  /** What came before a lesson was written, and refusals of no lesson. */
  before: { at: number; title: string; says: { problem: string; fix?: string }[] }[]
  /** What they are taken to have met before, in the plan's words. */
  starts: string | null
  known: string[]
  lessons: ChainLesson[]
  /** What a use asks for that nothing before it teaches. */
  untaught: number
  refused: number
  full: boolean
  /** False where the course was made before this was kept, or by hand. */
  kept: boolean
}

const isLoose = (value: unknown): value is Loose => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const inOrder = (value: unknown): unknown => (Array.isArray(value) ? value.map(inOrder) : isLoose(value) ? Object.fromEntries(Object.entries(value).filter(([, one]) => one !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, one]) => [name, inOrder(one)])) : value)
/** The same value, whatever order its fields are in: the database keeps them in its own. */
export const sameValue = (one: unknown, other: unknown) => JSON.stringify(inOrder(one)) === JSON.stringify(inOrder(other))

// What a page says, in words -------------------------------------------------------------------

const FIELDS: Record<string, string> = {
  prompt: 'Question', body: 'Explanation', teach: 'Explanation', title: 'Title', why: 'Why It Is Right', whyRight: 'Why It Is Right', say: 'The Robot Says', point: 'The Robot Points At',
  help: 'Help', hint: 'Hint', hints: 'Hints', mistakes: 'Replies to Mistakes', choices: 'Choices', answer: 'Answer', answers: 'Answers', before: 'Picture', kind: 'Lesson Type', sameAs: 'Answer', solution: 'Solution',
}
const named = (field: string) => FIELDS[field] ?? field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase())

/** Any value as words, never as code. */
function inWords(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return value.map(inWords).filter(Boolean).join(value.some(one => typeof one === 'object') ? '\n' : ', ')
  // A reply to one answer: the answer, then what is said to it.
  const { say, hint, id, worked: _, ...to } = value as Loose
  const reply = text(say) ?? text(hint)
  if (reply) return [Object.values(to).map(inWords).filter(Boolean).join(', '), reply].filter(Boolean).join(': ')
  if (text(id) && text(to.label)) return [to.label, ...Object.entries(to).filter(([name]) => name !== 'label').map(([name, one]) => `${named(name)} ${inWords(one)}`)].join(', ')
  return Object.entries(value).filter(([name]) => name !== 'id' && name !== 'worked').map(([name, one]) => [name, inWords(one)] as const).filter(([, said]) => said)
    .map(([name, said]) => `${named(name)}: ${said}`).join(', ')
}

const fieldsOf = (page: Loose | null | undefined): Map<string, unknown> => {
  const { input, id: _, kind, say, help, point, before, ...rest } = page ?? {}
  const { title, prompt, body, teach, ...inside } = isLoose(input) ? input : {}
  // As somebody meets them on the page.
  return new Map(Object.entries({ kind, say, title, before, teach, body, prompt, ...inside, point, help, ...rest }).filter(([name, value]) => name !== 'worked' && value !== undefined))
}

/** The fields that are not the same, as somebody would name them. */
export function whatChanged(before: Loose | null, after: Loose | null): ChainChange[] {
  const [old, now] = [fieldsOf(before), fieldsOf(after)]
  return [...new Set([...now.keys(), ...old.keys()])].filter(name => !sameValue(old.get(name), now.get(name)))
    .map(name => ({ field: named(name), before: inWords(old.get(name)) || null, after: inWords(now.get(name)) || null }))
}

const shownBy = (page: Loose | null | undefined) => {
  const input = isLoose(page?.input) ? page.input : {}
  return (text(input.prompt) ?? text(input.title) ?? text(input.body) ?? text(input.teach))?.replace(/\*\*|`|\$/g, '') ?? null
}

// What a step of the plan says ------------------------------------------------------------------

interface Step { does: string | null; way: string | null; teaches: string | null; uses: string[]; because: string | null }
/** A step as the plan keeps it. Plans from before have one sentence a page. */
function stepOf(step: unknown): Step {
  if (!isLoose(step)) return { does: null, way: null, teaches: text(step), uses: [], because: null }
  const uses = (Array.isArray(step.uses) ? step.uses : [step.uses]).map(text).filter(one => one !== null)
  return { does: text(step.do), way: text(step.way), teaches: text(step.teaches), uses, because: text(step.because) }
}

const thing = (words: string) => words.toLowerCase().replace(/\s+/g, ' ').trim()

/** For every use of every page, where it was taught first. A thing is the same only in the same words, as the plan's own check has it. */
function usesFrom(lessons: readonly Step[][], known: readonly string[]): ChainUse[][][] {
  const taught = new Map<string, PageRef | 'known'>()
  const came = new Set(known.map(thing))
  return lessons.map((steps, lesson) => steps.map((step, page) => {
    const uses = step.uses.map((what): ChainUse => ({ what, from: taught.get(thing(what)) ?? (came.has(thing(what)) ? 'known' : null) }))
    if (step.teaches && !taught.has(thing(step.teaches))) taught.set(thing(step.teaches), { lesson: lesson + 1, page: page + 1 })
    return uses
  }))
}

// The tries of a lesson --------------------------------------------------------------------------

type LessonTry = Extract<TrailEntry, { kind: 'lesson' }>
const PAGE = /^pages\[(\d+)\]/

/** Which page before each page now was. A page that is the same is itself. The others go by their place among their kind. */
function camefrom(before: readonly Loose[], now: readonly Loose[]): (number | null)[] {
  if (before.length === now.length) return now.map((_, n) => n)
  const free = new Set(before.keys())
  const take = (n: number | undefined) => (n === undefined ? null : (free.delete(n), n))
  const exact = now.map(page => take([...free].find(n => sameValue(before[n], page))))
  return exact.map((found, n) => found ?? take([...free].find(one => before[one]!.kind === now[n]!.kind)))
}

interface Line { first: Loose; now: Loose; story: ChainStep[] }

/** Each page of the lesson with all that happened to it, in the order the pages stand now. */
function linesOf(tries: readonly LessonTry[]): { lines: Line[]; says: ChainLesson['says'] } {
  let lines: Line[] = []
  let kept: Loose[] = []
  const says: ChainLesson['says'] = []
  for (const one of tries) {
    const now: Loose[] = one.pages.length === one.count ? [] : kept.slice(0, one.count)
    for (const { at, page } of one.pages) now[at] = page
    if (!now.length) {
      // Its pages were not kept, so what was said of one is said with its number.
      const told = (one.problems ?? []).map(({ at, message, fix }) => ({ at: one.at, problem: PAGE.test(at) ? `Page ${Number(PAGE.exec(at)![1]) + 1}: ${message}` : message, ...(fix ? { fix } : {}) }))
      says.push(...(told.length || !one.why || one.end !== 'refused' ? told : [{ at: one.at, problem: one.why }]))
      continue
    }
    const from = camefrom(lines.map(line => line.now), now)
    lines = now.map((page, n) => {
      const old = from[n] === null ? undefined : lines[from[n]!]
      if (!old) return { first: page, now: page, story: lines.length ? [{ at: one.at, what: 'added' as const, says: [], changes: [] }] : [] }
      const changes = whatChanged(old.now, page)
      return { ...old, now: page, story: changes.length ? [...old.story, { at: one.at, what: 'changed' as const, says: [], changes }] : old.story }
    })
    for (const { at, message, fix } of one.problems ?? []) {
      const line = lines[Number(PAGE.exec(at)?.[1] ?? -1)]
      const said = { problem: message, ...(fix ? { fix } : {}) }
      if (!line) { says.push({ at: one.at, ...said }); continue }
      const last = line.story.at(-1)
      if (last?.at === one.at && last.what === 'refused') last.says.push(said)
      else line.story = [...line.story, { at: one.at, what: 'refused', says: [said], changes: [] }]
    }
    if (one.end === 'second-look') for (const line of lines) if (line.now.kind === 'text') line.story = [...line.story, { at: one.at, what: 'second-look', says: [], changes: [] }]
    if (one.end === 'refused' && !one.problems?.length && one.why) says.push({ at: one.at, problem: one.why })
    if (!one.lost) kept = now
  }
  return { lines, says }
}

/** What an edit did to a page that was saved. */
function editsOf(changes: readonly TrailChange[], lessonId: string, pageId: unknown): ChainStep[] {
  if (typeof pageId !== 'string') return []
  const about = (calls: readonly OpCall[]) => calls.map(({ op, args }) => ({ op, args: args as Loose })).filter(({ op, args }) => op.startsWith('page.') && args.lessonId === lessonId && (args.pageId === pageId || (isLoose(args.page) && args.page.id === pageId)))
  const fields = (args: Loose | undefined): Loose => {
    const { lessonId: _, pageId: __, at: ___, page, ...rest } = args ?? {}
    return isLoose(page) ? page : rest
  }
  return changes.filter(({ kind }) => kind !== 'create').flatMap(({ at, ops, was }) => {
    const [now, old] = [about(ops), about(was)]
    return now.length ? [{ at, what: 'edited' as const, says: [], changes: now.flatMap(({ args }, n) => {
      // What an edit does not name stays as it was.
      const before = fields(old[n]?.args)
      return whatChanged(before, Object.fromEntries(Object.entries({ ...before, ...fields(args) }).filter(([, value]) => value !== null)))
    }) }] : []
  })
}

// The chain ----------------------------------------------------------------------------------------

const TOOK = { asked: 'Asked Syntax how to make it', resumed: 'Came back to go on with it', 'plan-refused': 'The plan was refused', plan: 'The plan was kept', 'course-refused': 'A whole course was refused', 'edit-refused': 'A change was refused', 'call-refused': 'A call was refused' } as const

/** `course`: as it is now. `trail`: null for a course no record was kept of, and then `plan` is what its file says. */
export function chainOf(course: Pick<CourseDoc, 'name' | 'lessons'> | null, trail: Trail | null, plan: FilePlan | null = null): Chain {
  const entries = trail?.entries ?? []
  const about: FilePlan | null = trail?.plan ?? plan
  const planned = about?.lessons ?? []
  const lessons = course?.lessons ?? []
  const planOf = (lesson: LessonDoc, n: number) => planned.find(one => one.id === lesson.id) ?? planned.find(one => one.name === lesson.name) ?? (trail ? undefined : planned[n])
  // In the order of the course, then what is still to be written.
  const made = lessons.map((lesson, n) => ({ lesson, plan: planOf(lesson, n) }))
  const all: { lesson: LessonDoc | null; plan: (typeof planned)[number] | undefined }[] = [...made, ...planned.filter(one => !made.some(({ plan }) => plan === one)).map(one => ({ lesson: null, plan: one }))]
  const steps = all.map(({ plan }) => (plan?.steps ?? []).map(stepOf))
  const known = about?.knows ?? []
  const uses = usesFrom(steps, known)

  const chain = all.map(({ lesson, plan }, n): ChainLesson => {
    const id = lesson?.id ?? plan?.id ?? ''
    const tries = entries.filter((entry): entry is LessonTry => entry.kind === 'lesson' && entry.lessonId === id)
    const { lines, says } = linesOf(tries)
    const now = lesson?.pages as unknown as Loose[] | undefined
    // A saved lesson has its own pages and may have been changed since. Syntax's own page of what they will learn is no part of the plan.
    const own = now?.filter(page => page.id !== 'what-you-learn')
    const pages = own ?? lines.map(line => line.now)
    const length = Math.max(pages.length, steps[n]!.length)
    const first = lines.length === pages.length ? lines : pages.map(page => lines.find(line => sameValue(line.now.input, page.input) || shownBy(line.now) === shownBy(page)))
    return {
      id, name: lesson?.name ?? plan?.name ?? id, can: text((plan as { can?: string } | undefined)?.can), state: lesson ? 'saved' : tries.length ? 'not-saved' : 'not-written',
      tries: tries.map(({ at, end, why }) => ({ at, end, ...(why ? { why } : {}) })), says, notes: tries.flatMap(({ notes }) => notes ?? []),
      pages: Array.from({ length }, (_, at) => {
        const step = steps[n]![at]
        return {
          number: at + 1, teaches: step?.teaches ?? null, way: step?.way ?? null, does: step?.does ?? null, uses: uses[n]![at] ?? [], because: step?.because ?? null,
          shows: shownBy(pages[at]), kind: text(pages[at]?.kind), first: first[at] ? whatChanged(null, first[at]!.first) : [],
          story: [...(first[at]?.story ?? []), ...editsOf(trail?.changes ?? [], id, pages[at]?.id)],
        }
      }),
    }
  })

  const before = entries.flatMap((entry): Chain['before'] => {
    if (entry.kind === 'lesson' || entry.kind === 'full') return []
    const title = TOOK[entry.kind]
    if (entry.kind === 'asked') return [{ at: entry.at, title, says: [['Topic', entry.topic], ['Learner', entry.learner], ['Level', entry.level], ['Length', entry.length], ['Knows', entry.experience]].flatMap(([name, said]) => (said ? [{ problem: `${name}: ${said}` }] : [])) }]
    if (entry.kind === 'plan') return [{ at: entry.at, title, says: [{ problem: `${entry.plan.lessons.length} ${entry.plan.lessons.length === 1 ? 'lesson' : 'lessons'}: ${entry.plan.lessons.map(({ name }) => name).join(', ')}` }] }]
    if (entry.kind === 'resumed') return [{ at: entry.at, title, says: [] }]
    const problems = 'problems' in entry ? entry.problems.map(({ at, message, fix }) => ({ problem: [lessonAt(at, entry), message].filter(Boolean).join(': '), ...(fix ? { fix } : {}) })) : []
    return [{ at: entry.at, title, says: problems.length ? problems : [{ problem: entry.why }] }]
  })

  const only = (values: (string | null)[]) => [...new Set(values.filter(one => one !== null))]
  return {
    name: course?.name ?? trail?.name ?? '', asked: trail?.asked ?? entries.flatMap(entry => (entry.kind === 'asked' && entry.asked ? [entry.asked] : []))[0] ?? null,
    ai: only(entries.map(({ ai }) => ai)), guidance: only(entries.map(({ guidance }) => guidance)),
    from: entries[0]?.at ?? trail?.changes[0]?.at ?? null, to: entries.at(-1)?.at ?? trail?.changes.at(-1)?.at ?? null,
    before, starts: about?.from ?? null, known, lessons: chain,
    untaught: uses.flat(2).filter(({ from }) => from === null).length,
    refused: entries.filter(entry => entry.kind.endsWith('refused') || (entry.kind === 'lesson' && entry.end === 'refused')).length,
    full: entries.some(({ kind }) => kind === 'full'), kept: entries.length > 0,
  }
}

/** The lesson a refusal of a plan is about, by its name. */
function lessonAt(at: string, entry: TrailEntry): string | null {
  const n = /^lessons\[(\d+)\]/.exec(at)?.[1]
  const lesson = n !== undefined && entry.kind === 'plan-refused' ? entry.lessons[Number(n)] : null
  return isLoose(lesson) ? text(lesson.name) : null
}

// All of it in words, for an AI to read ------------------------------------------------------------

const clock = (at: number) => `${new Date(at).toISOString().slice(0, 19).replace('T', ' ')} UTC`
const indent = (words: string) => words.replace(/\n/g, '\n    ')
const DID = { refused: 'Refused', 'second-look': 'Sent back to be explained again', changed: 'Changed', added: 'Added', edited: 'Edited after it was saved' } as const
export const placeSaid = ({ lesson, page }: PageRef, own: number) => (lesson === own ? `page ${page}` : `lesson ${lesson}, page ${page}`)

export function chainInWords(chain: Chain): string {
  const fixed = ({ problem, fix }: { problem: string; fix?: string }) => `${problem}${fix ? ` To put it right: ${fix}` : ''}`
  const lines = [
    `# How "${chain.name}" Was Made`,
    chain.asked && `The person asked: ${chain.asked}`,
    chain.ai.length && `Made by: ${chain.ai.join(', ')}. The model is not known.`,
    chain.guidance.length && `What Syntax told it: version ${chain.guidance.join(', ')}.`,
    chain.from !== null && chain.to !== null && `From ${clock(chain.from)} to ${clock(chain.to)}. Refused ${chain.refused} times.`,
    !chain.kept && 'No record was kept while this course was made, so refusals and earlier tries are not here.',
    chain.full && 'The record is full, so what came later is not here.',
    chain.starts && `Starts from: ${chain.starts}`,
    chain.known.length && `Known before the first page: ${chain.known.join('; ')}`,
    ...(chain.before.length ? ['\n## Before the Lessons', ...chain.before.flatMap(({ at, title, says }) => [`- ${clock(at)}: ${title}`, ...says.map(one => `  - ${indent(fixed(one))}`)])] : []),
    ...chain.lessons.flatMap((lesson, n) => [
      `\n## Lesson ${n + 1}: ${lesson.name}${lesson.state === 'not-written' ? ' (not written)' : lesson.state === 'not-saved' ? ' (never saved)' : ''}`,
      lesson.can && `After it they can: ${lesson.can}`,
      ...lesson.tries.map(({ at, end }, i) => `- Try ${i + 1}, ${clock(at)}: ${end === 'saved' ? 'saved' : end === 'refused' ? 'refused' : 'right, and sent back to be explained again'}`),
      ...lesson.says.map(one => `- Said of the whole lesson, ${clock(one.at)}: ${indent(fixed(one))}`),
      ...lesson.notes.map(note => `- Syntax put right: ${indent(note)}`),
      ...lesson.pages.flatMap(page => [
        `\n### Page ${page.number}${page.kind ? ` (${page.kind})` : ''}`,
        page.teaches && `Teaches: ${page.teaches}${page.way ? ` (${page.way})` : ''}`,
        page.does && `The plan: ${page.does}`,
        ...page.uses.map(({ what, from }) => `Uses: ${what} (${from === null ? 'NO PAGE BEFORE IT TEACHES THIS' : from === 'known' ? 'known before the course' : `taught on ${placeSaid(from, n + 1)}`})`),
        page.because && `Stands here because: ${page.because}`,
        ...(page.first.length ? ['As first sent:', ...page.first.map(({ field, after }) => `  - ${field}: ${indent(after ?? '')}`)] : page.shows ? [`Shows: ${page.shows}`] : []),
        ...page.story.flatMap(step => [
          `${DID[step.what]}, ${clock(step.at)}`,
          ...step.says.map(one => `  - ${indent(fixed(one))}`),
          ...step.changes.map(({ field, before, after }) => `  - ${field}\n    Before: ${indent(before ?? 'nothing')}\n    After: ${indent(after ?? 'taken out')}`),
        ]),
      ]),
    ]),
  ]
  return lines.filter(line => typeof line === 'string').join('\n')
}
