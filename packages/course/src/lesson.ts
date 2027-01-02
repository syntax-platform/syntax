import { z } from 'zod'
import type { PageDoc, PageHelp } from './doc.js'
import type { LessonTypes, Question } from './lesson-types.js'
import type { ActionCall, Verdict } from './parts/core/contract.js'
import { stagesOf, type Stage } from './stages.js'
import { pictureReply } from './figures/picture-reply.js'
import { inOrder, shortHash } from './parts/core/signature.js'

const Visit = z.object({
  signature: z.string(),
  phase: z.enum(['ask', 'hint', 'right', 'reveal', 'read', 'passed']),
  answer: z.unknown(),
  misses: z.int().min(0).max(3),
  repeat: z.int().nonnegative(),
  note: z.string(),
  /** Wrong answers since the page was last opened fresh, oldest first. Saves made before 2026-12-13 have none. */
  tried: z.array(z.unknown()).default([]),
})
type Visit = z.infer<typeof Visit>
const Snapshot = z.object({
  version: z.literal(2),
  spent: z.number().nonnegative(),
  visits: z.record(z.string(), Visit),
})
export type LessonSave = z.infer<typeof Snapshot>
/** Each visit is read on its own, so one damaged page cannot take the others with it. */
const Opened = Snapshot.extend({ visits: z.record(z.string(), z.unknown()) })

export type LessonAction =
  | { type: 'answer'; value: unknown }
  | { type: 'act'; call: ActionCall }
  | { type: 'check' | 'try-again' | 'show-answer' | 'continue' | 'restart' }

/** How one page went. The lesson's top bar draws one piece for each of these. */
export type PageOutcome = 'none' | 'first' | 'miss' | 'shown'

export interface LessonStep {
  id: string
  /** "now" is the page still being worked on. A page that comes back at the end is "again". */
  state: 'todo' | 'now' | 'done' | 'again'
  outcome: PageOutcome
  /** Only in a lesson built round problems (stages.ts). */
  stage?: Stage
}

export interface LessonOptions {
  saved?: unknown
  now?: () => number
  drawable?: (kind: string) => boolean
  hasNext?: boolean
}

interface Page {
  doc: PageDoc
  rules?: Question<unknown, unknown>
  graded: boolean
  visit: Visit
}

export function pageSignature(page: Pick<PageDoc, 'kind' | 'input' | 'before' | 'task'>): string {
  return shortHash(page.kind + ':' + inOrder(page.input) + (page.before ? inOrder(page.before) : '') + (page.task ?? ''))
}

/**
 * A page as a learner answered it. A hint is only said after an answer, so a page that gains better ones is the same
 * question, and the learner's place on it is kept.
 */
export function withoutHints<T extends Pick<PageDoc, 'input'>>(page: T): T {
  const text = JSON.stringify(page.input ?? null, (key, value: unknown) => (key === 'hint' || key === 'hints' ? undefined : value))
  return { ...page, input: JSON.parse(text) as T['input'] }
}

type Asked = Pick<PageDoc, 'kind' | 'input' | 'before' | 'task'>

/** The page without what is only looked at above it. Words and code there are part of what is asked, so they stay. */
function withoutPictures(page: Asked): Asked {
  const before = page.before?.filter(part => 'text' in part || ('figure' in part && (part.figure.type === 'code' || part.figure.type === 'program')))
  return { ...page, before: before?.length ? before : undefined }
}

/** Keypad and tiles can carry their picture in their own input. */
function withoutOwnPicture(page: Asked): Asked {
  const { figure, ...input } = (page.input ?? {}) as { figure?: { type?: string } }
  return figure && figure.type !== 'code' ? { ...page, input } : page
}

/**
 * The mark a learner's place is saved with. A page that gains a hint, or gains, loses or changes the picture above it,
 * asks the same question. A picture that is answered in is the page's own input, and changes it.
 */
const markOf = (page: PageDoc): string => pageSignature(withoutHints(withoutOwnPicture(withoutPictures(page))))

const relabelled = (page: PageDoc, say: (label: string) => string): PageDoc =>
  ({ ...page, input: JSON.parse(JSON.stringify(page.input ?? null, (key, value: unknown) => (key === 'label' && typeof value === 'string' ? say(value) : value))) as PageDoc['input'] })
/** A page to put in order as it was read while the lines of a program were plain words, and while they lost the spaces before them. */
const asOnceRead = (page: PageDoc): PageDoc[] => {
  const plain = relabelled(page, label => label.replace(/^`([^`]*)`$/, '$1'))
  return [page, plain, ...[page, plain].map(one => relabelled(one, label => label.trim()))]
}

/** Places saved before the mark left these out. */
const oldMarksOf = (doc: PageDoc): string[] =>
  (doc.kind === 'put-in-order' ? asOnceRead(doc) : [doc]).flatMap(page => [page, withoutPictures(page), withoutOwnPicture(withoutPictures(page))])
    .flatMap(one => [pageSignature(one), pageSignature(withoutHints(one))])

function fresh(doc: PageDoc, rules: Page['rules'], graded: boolean, repeat = 0): Visit {
  return {
    signature: markOf(doc), phase: graded ? 'ask' : 'read',
    answer: rules ? rules.begin(doc.input) : null, misses: 0, repeat, note: '', tried: [],
  }
}

function accepts({ rules, doc }: Page, answer: unknown): boolean {
  return rules ? rules.answer.safeParse(answer).success && (rules.valid?.(doc.input, answer) ?? true) : answer === null
}

/**
 * A question the learner has moved past stays finished when its words change, as long as their answer is still right.
 * One they are still on is asked again, and words that are only read are read again.
 */
function fits(page: Page, v: Visit): boolean {
  const same = [page.visit.signature, ...oldMarksOf(page.doc)].includes(v.signature)
  if ((!same && !(page.graded && v.phase === 'passed')) || !accepts(page, v.answer)) return false
  if (!page.graded) return (v.phase === 'read' || v.phase === 'passed') && !v.misses && !v.repeat
  if (v.phase === 'read' || (v.phase !== 'reveal' && v.misses >= 3)) return false
  if (v.phase === 'hint' && !v.misses) return false
  if (v.phase === 'right' || v.phase === 'passed' || v.phase === 'hint') {
    const outcome = page.rules!.judge(page.doc.input, v.answer)?.outcome
    return outcome === (v.phase === 'hint' ? 'wrong' : 'right')
  }
  return true
}

/** Everything wrong has been tried, so there is nothing left to ask. */
function spent({ rules, doc }: Page, tried: readonly unknown[]): boolean {
  return rules?.spent?.(doc.input, tried) ?? false
}

/** The hints the author wrote, in the order to give them. Most pages have one or none. */
function writtenHints(input: unknown): string[] {
  const { hint, hints } = (input ?? {}) as { hint?: unknown; hints?: unknown }
  return (Array.isArray(hints) ? hints : [hint]).filter((text): text is string => typeof text === 'string' && !!text.trim())
}

/** The hints of a page as it stands: what its lesson type works out from the answer, or what the author wrote. */
const hintsOf = ({ doc, rules, visit }: Page): string[] =>
  !rules?.hints ? writtenHints(doc.input) : visit.phase === 'ask' || visit.phase === 'hint' ? rules.hints(doc.input, visit.answer) : []

/** All the help on a page, one after the other. The author's step takes the place of a single hint, which is also what
 *  a wrong answer is told and is all the help there is on a page from before. Steps to a long task come after it. */
function helpOf(page: Page, hints: readonly string[]): PageHelp[] {
  const { help, input } = page.doc, single = !page.rules?.hints && !Array.isArray((input as { hints?: unknown } | null)?.hints)
  return [...(help ? [help] : []), ...(help && single ? [] : hints).map(step => ({ step }))]
}

/** All that a question can say before it is over, the longest first: its hints, and what it says to an answer. */
export function repliesOf(question: Question<unknown, unknown>, page: PageDoc): string[] {
  const { input } = page
  const seen = (question.couldSay?.(input) ?? []).map(said => pictureReply(page, said) ?? '')
  const { help } = page
  const all = [...(help ? [help.step, ...(help.pick ?? []).map(({ say }) => say ?? '')] : []), ...(question.everyNote?.(input) ?? []), ...(question.hints ? [] : writtenHints(input)), ...seen]
  return [...new Set(all.filter(Boolean))].sort((a, b) => b.length - a.length)
}

/** Whether a wrong try counts. Where many tries are how the work is done, such as running code, none does. */
const missed = ({ visit: v, rules }: Page) => (!rules?.patient && v.misses > 0) || v.repeat > 0 || (rules?.slipped?.(v.answer) ?? false)

/** What the page goes on with once this part of it is over, or null when that was the last. */
const onwardOf = ({ visit: v, rules, doc }: Page) => rules?.onward?.(doc.input, v.answer, v.phase === 'reveal' ? 'shown' : v.misses ? 'miss' : 'first') ?? null

function outcomeOf(page: Page): PageOutcome {
  const { visit: v } = page
  if (v.phase === 'right' || v.phase === 'passed') return missed(page) ? 'miss' : 'first'
  return v.phase === 'reveal' || v.repeat ? 'shown' : 'none'
}

/** The author's words come first, then what the picture shows of the answer, then what the lesson type says of any. */
function noteOf({ doc, rules }: Page, answer: unknown, verdict: Verdict | null): string {
  const seen = verdict?.outcome === 'wrong' && verdict.general ? pictureReply(doc, rules?.says?.(doc.input, answer) ?? null) : null
  return seen ?? verdict?.note ?? ''
}

/** The next page is derived from unfinished visits. A reveal goes to the tail with a fresh answer. */
export class LessonEngine {
  private readonly pages: Page[] = []
  private readonly clock: () => number
  private since: number
  private spent = 0
  /** Work on pages this version cannot draw, kept for the version that can. */
  private readonly kept: Record<string, unknown> = {}
  private stages: Stage[] | null = null
  readonly skipped: string[] = []
  readonly notices: string[] = []

  /** The pages as they are shown: what each lesson type makes of the words that were sent, and none it cannot draw. */
  get docs(): PageDoc[] {
    return this.pages.map(page => page.doc)
  }

  constructor(docs: readonly PageDoc[], lessonTypes: LessonTypes, private readonly options: LessonOptions = {}) {
    this.clock = options.now ?? Date.now
    this.since = this.clock()
    let saved: z.infer<typeof Opened> | undefined
    if (options.saved != null) {
      try { saved = Opened.safeParse(options.saved).data } catch { /* unreadable save */ }
      if (!saved) this.notices.push('Your place could not be read. Start again from the first page.')
    }
    const skip = (id: string) => {
      this.skipped.push(id)
      if (saved && Object.hasOwn(saved.visits, id)) this.kept[id] = saved.visits[id]
    }
    for (const raw of docs) {
      try {
        const lessonType = lessonTypes.get(raw.kind)
        if (!lessonType || options.drawable?.(raw.kind) === false) {
          skip(raw.id)
          continue
        }
        const doc = { ...raw, input: lessonType.input.parse(raw.input) }
        const rules = lessonType.question
        const graded = !!rules && (rules.graded?.(doc.input) ?? true)
        const page = { doc, rules, graded, visit: fresh(doc, rules, graded) }
        if (saved && Object.hasOwn(saved.visits, doc.id)) {
          const prior = Visit.safeParse(saved.visits[doc.id]).data
          try {
            if (prior && fits(page, prior)) {
              const { signature } = page.visit
              page.visit = { ...prior, signature }
              if (prior.phase === 'hint') {
                // An older save says a page was missed but not with what. The answer it kept is the last one.
                if (!prior.tried.length) page.visit.tried = [prior.answer]
                // The page may have a better reason by now.
                page.visit.note = noteOf(page, prior.answer, rules!.judge(doc.input, prior.answer)) || prior.note
              }
              if (prior.phase === 'hint' && spent(page, page.visit.tried)) this.show(page)
              this.spent = saved.spent
            } else this.notices.push(`Page "${doc.id}" changed or could not be restored. Try it again.`)
          } catch {
            this.notices.push(`Your answer on "${doc.id}" could not be read. Try that page again.`)
          }
        }
        this.pages.push(page)
      } catch {
        skip(raw.id)
      }
    }
    this.stages = stagesOf(this.docs)
  }

  private show({ visit: v, rules: q, doc }: Page) {
    if (q?.reveal) v.answer = q.reveal(doc.input, v.answer)
    v.phase = 'reveal'
  }

  /** The next part of the same page starts as a page does, with no misses. */
  private goOn(v: Visit, answer: unknown) {
    Object.assign(v, { phase: 'ask', answer: structuredClone(answer), misses: 0, note: '', tried: [] } satisfies Partial<Visit>)
  }

  private step(page: Page, current: Page | undefined): LessonStep {
    const { phase } = page.visit
    const partway = phase === 'reveal' && onwardOf(page) !== null
    const outcome = partway ? 'none' : outcomeOf(page)
    const open = partway || ['ask', 'hint', 'read'].includes(phase)
    const state = page === current && open ? 'now' : outcome === 'none' ? 'todo' : outcome === 'shown' ? 'again' : 'done'
    return { id: page.doc.id, state, outcome }
  }

  private get current() {
    let next: Page | undefined
    for (const page of this.pages) {
      if (page.visit.phase === 'passed') continue
      if (!next || page.visit.repeat < next.visit.repeat) next = page
    }
    return next
  }

  private get elapsed() {
    return this.spent + (this.current ? Math.max(0, this.clock() - this.since) : 0)
  }

  save(): LessonSave {
    return structuredClone({
      version: 2, spent: this.elapsed,
      visits: { ...this.kept, ...Object.fromEntries(this.pages.map(p => [p.doc.id, p.visit])) },
    }) as LessonSave
  }

  /** The pages that are done and behind the learner, in the order of the lesson. */
  get done(): string[] {
    return this.pages.filter(page => page.visit.phase === 'passed').map(page => page.doc.id)
  }

  /** A page that is done, as it was left, to look at again. The learner's place in the lesson stays where it is. */
  look(id: string): LessonReading | null {
    const page = this.pages.find(({ doc, visit }) => doc.id === id && visit.phase === 'passed')
    if (!page) return null
    const { visit } = page
    page.visit = { ...visit, phase: page.graded ? 'right' : 'read' }
    try {
      return this.read(page)
    } finally {
      page.visit = visit
    }
  }

  read(page = this.current) {
    const v = page?.visit
    const q = page?.rules
    const input = page?.doc.input
    const phase = v?.phase ?? (this.pages.length ? 'done' : 'empty')
    const graded = this.pages.filter(p => p.graded)
    const solved = graded.filter(p => ['right', 'passed'].includes(p.visit.phase))
    const firstRight = solved.filter(p => !missed(p))
    const button = phase === 'empty' ? 'Back' : phase === 'done' ? (this.options.hasNext ? 'Next Lesson' : 'Finish Course')
      : phase === 'hint' ? 'Try Again' : phase === 'ask' ? 'Check' : 'Continue'
    const over = phase === 'right' || phase === 'reveal'
    /** Its answer was shown, and there is more of this page to do. */
    const partway = phase === 'reveal' && !!page && onwardOf(page) !== null
    const status = {
      phase, partway, button, page: page?.doc, answer: v?.answer, misses: v?.misses ?? 0,
      repeat: !!v?.repeat, visit: v?.repeat ?? 0, note: v?.note ?? '', spent: this.elapsed,
      index: page ? this.pages.indexOf(page) : this.pages.length, count: this.pages.length,
      graded: graded.map(p => p.doc.id), mastered: solved.map(p => p.doc.id), firstRight: firstRight.map(p => p.doc.id),
      steps: this.pages.map((p, i) => ({ ...this.step(p, page), ...(this.stages ? { stage: this.stages[i]! } : {}) })),
      missedPages: graded.filter(missed).map(p => p.doc.id),
      tried: structuredClone(v?.tried ?? []),
      canShowAnswer: phase === 'hint' && (v?.misses ?? 0) >= 2,
    }
    try {
      const hints = page ? hintsOf(page) : []
      return {
        ...status,
        canCheck: phase === 'ask' && !!q?.canCheck(input, v?.answer),
        offers: phase === 'ask' ? q?.offers?.(input, v?.answer) ?? [] : [],
        rightWords: over ? q?.rightWords(input, v!.answer) ?? '' : '',
        why: over ? q?.why(input, v!.answer) ?? '' : '',
        help: page ? helpOf(page, hints) : [],
        hint: hints[0] ?? (page && phase === 'hint' ? pictureReply(page.doc, q?.says?.(input, v!.answer) ?? null) : null),
        shownAnswer: over ? structuredClone(q?.reveal ? q.reveal(input, v!.answer) : v!.answer) : null,
      }
    } catch {
      return { ...status, canCheck: false, offers: [], rightWords: '', why: '', help: [], hint: null, shownAnswer: null, note: 'This question stopped working. Start over or open another lesson.' }
    }
  }

  /** What Continue will show, without going there. */
  ahead() {
    const page = this.current
    if (!page) return this.read()
    const { visit } = page
    const { spent } = this
    page.visit = { ...visit }
    try {
      return this.send({ type: 'continue' })
    } finally {
      page.visit = visit
      this.spent = spent
    }
  }

  send(action: LessonAction) {
    try {
      this.apply(action)
    } catch {
      const page = this.current
      if (page) page.visit.note = `Page "${page.doc.id}" could not read this answer. Change it and try again.`
    }
    return this.read()
  }

  private apply(action: LessonAction) {
    if (action.type === 'restart') {
      for (const p of this.pages) p.visit = fresh(p.doc, p.rules, p.graded)
      this.spent = 0
      this.since = this.clock()
      return
    }
    const page = this.current
    if (!page) return
    const { visit: v, rules: q, doc } = page
    const { input } = doc
    if (action.type === 'continue') {
      const over = v.phase === 'reveal' || (v.phase === 'right' && !!q?.again)
      const next = over ? onwardOf(page) : null
      const again = over && !next ? (q?.again ? q.again(input, v.answer, v.phase === 'reveal' ? 'shown' : 'right') : q!.begin(input)) : null
      if (next !== null) this.goOn(v, next)
      else if (again !== null) {
        const tail = Math.max(...this.pages.map(p => p.visit.repeat))
        page.visit = { ...fresh(doc, q, true, tail + 1), answer: again }
      } else if (v.phase === 'right' || v.phase === 'read') {
        const elapsed = this.elapsed
        v.phase = 'passed'
        if (!this.current) this.spent = elapsed
      }
      return
    }
    if (!q) return
    // A new answer while the page says "not yet" is trying again and answering in one step.
    const answering = action.type === 'answer' || action.type === 'act'
    if (v.phase === 'hint' && (action.type === 'try-again' || answering)) {
      if (q.retry) v.answer = q.retry(input, v.answer)
      v.phase = 'ask'
      v.note = ''
      if (!answering) return
    }
    if (action.type === 'show-answer' && (v.phase === 'ask' || v.phase === 'hint')) {
      this.show(page)
      v.note = ''
      return
    }
    if (v.phase !== 'ask' && v.phase !== 'read') return
    if (action.type === 'answer' || action.type === 'act') {
      const result = action.type === 'answer' ? { ok: true, value: action.value } as const : q.act?.(input, v.answer, action.call)
      if (!result?.ok || !accepts(page, result.value)) {
        v.note = `Page "${doc.id}": ${result && !result.ok ? result.fix : 'Use an answer that matches the example and the allowed choices.'}`
        return
      }
      v.answer = structuredClone(result.value)
      v.note = ''
    }
    if (action.type !== 'check' || !page.graded) return
    const verdict = q.canCheck(input, v.answer) ? q.judge(input, v.answer) : null
    if (!verdict || verdict.outcome === 'undecided') {
      v.note = verdict?.note || q.whyNoCheck?.(input, v.answer) || 'Complete the answer before checking it.'
      return
    }
    v.note = noteOf(page, v.answer, verdict)
    if (verdict.outcome === 'right') {
      const next = onwardOf(page)
      if (next !== null) this.goOn(v, next)
      else v.phase = 'right'
    } else {
      // Work that takes many tries is never taken away: the answer is offered, and only shown when asked for.
      v.misses = q.patient ? Math.min(v.misses + 1, 2) : v.misses + 1
      v.tried = [...(q.patient ? [] : v.tried), structuredClone(v.answer)]
      if (v.misses >= 3 || spent(page, v.tried)) this.show(page)
      else v.phase = 'hint'
    }
  }
}

export type LessonReading = ReturnType<LessonEngine['read']>
