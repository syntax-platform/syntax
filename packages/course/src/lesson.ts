import { z } from 'zod'
import type { PageDoc } from './doc.js'
import type { KindRegistry, Question } from './kinds.js'
import type { ActionCall } from './parts/core/contract.js'

const Visit = z.object({
  signature: z.string(),
  phase: z.enum(['ask', 'hint', 'right', 'reveal', 'read', 'passed']),
  answer: z.unknown(),
  misses: z.int().min(0).max(3),
  repeat: z.int().nonnegative(),
  note: z.string(),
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

/** How one page sits in the lesson's top bar. */
export type StepSign = 'first' | 'miss' | 'shown' | 'now' | 'todo'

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

/** A server may hand an object back with its fields in another order. That is not an edit. */
function ordered(_: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
}

export function pageSignature(page: Pick<PageDoc, 'kind' | 'input' | 'before' | 'task'>): string {
  const text = page.kind + ':' + JSON.stringify(page.input ?? null, ordered) +
    (page.before ? JSON.stringify(page.before, ordered) : '') + (page.task ?? '')
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}

function fresh(doc: PageDoc, rules: Page['rules'], graded: boolean, repeat = 0): Visit {
  return {
    signature: pageSignature(doc), phase: graded ? 'ask' : 'read',
    answer: rules ? rules.begin(doc.input) : null, misses: 0, repeat, note: '',
  }
}

function accepts({ rules, doc }: Page, answer: unknown): boolean {
  return rules ? rules.answer.safeParse(answer).success && (rules.valid?.(doc.input, answer) ?? true) : answer === null
}

function fits(page: Page, v: Visit): boolean {
  if (v.signature !== page.visit.signature || !accepts(page, v.answer)) return false
  if (!page.graded) return (v.phase === 'read' || v.phase === 'passed') && !v.misses && !v.repeat
  if (v.phase === 'read' || (v.phase !== 'reveal' && v.misses >= 3)) return false
  if (v.phase === 'hint' && !v.misses) return false
  if (v.phase === 'right' || v.phase === 'passed' || v.phase === 'hint') {
    const outcome = page.rules!.judge(page.doc.input, v.answer)?.outcome
    return outcome === (v.phase === 'hint' ? 'wrong' : 'right')
  }
  return true
}

/** The next page is derived from unfinished visits. A reveal goes to the tail with a fresh answer. */
export class LessonEngine {
  private readonly pages: Page[] = []
  private readonly clock: () => number
  private since: number
  private spent = 0
  /** Work on pages this version cannot draw, kept for the version that can. */
  private readonly kept: Record<string, unknown> = {}
  readonly skipped: string[] = []
  readonly notices: string[] = []

  constructor(docs: readonly PageDoc[], kinds: KindRegistry, private readonly options: LessonOptions = {}) {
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
        const kind = kinds.get(raw.kind)
        if (!kind || options.drawable?.(raw.kind) === false) {
          skip(raw.id)
          continue
        }
        const doc = { ...raw, input: kind.input.parse(raw.input) }
        const rules = kind.question
        const graded = !!rules && (rules.graded?.(doc.input) ?? true)
        const page = { doc, rules, graded, visit: fresh(doc, rules, graded) }
        if (saved && Object.hasOwn(saved.visits, doc.id)) {
          const prior = Visit.safeParse(saved.visits[doc.id]).data
          try {
            if (prior && fits(page, prior)) {
              page.visit = prior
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

  read() {
    const page = this.current
    const v = page?.visit
    const q = page?.rules
    const input = page?.doc.input
    const phase = v?.phase ?? (this.pages.length ? 'done' : 'empty')
    const graded = this.pages.filter(p => p.graded)
    const solved = graded.filter(p => ['right', 'passed'].includes(p.visit.phase))
    const firstRight = solved.filter(p => !p.visit.misses && !p.visit.repeat)
    const button = phase === 'empty' ? 'Back' : phase === 'done' ? (this.options.hasNext ? 'Next Lesson' : 'Finish Course')
      : phase === 'hint' ? 'Try Again' : phase === 'ask' ? 'Check' : 'Continue'
    const status = {
      phase, button, page: page?.doc, answer: v?.answer, misses: v?.misses ?? 0,
      repeat: !!v?.repeat, visit: v?.repeat ?? 0, note: v?.note ?? '', spent: this.elapsed,
      index: page ? this.pages.indexOf(page) : this.pages.length, count: this.pages.length,
      graded: graded.map(p => p.doc.id), mastered: solved.map(p => p.doc.id), firstRight: firstRight.map(p => p.doc.id),
      steps: this.pages.map(p => p.visit.phase === 'right' || p.visit.phase === 'passed' ? (p.visit.misses || p.visit.repeat ? 'miss' : 'first') : p === page ? (p.visit.phase === 'reveal' ? 'shown' : 'now') : 'todo') as StepSign[],
      fill: phase === 'done' ? 1 : 0.1 + 0.9 * solved.length / Math.max(1, graded.length),
    }
    try {
      return {
        ...status,
        canCheck: phase === 'ask' && !!q?.canCheck(input, v?.answer),
        offers: phase === 'ask' ? q?.offers?.(input, v?.answer) ?? [] : [],
        rightWords: phase === 'reveal' ? q?.rightWords(input) ?? '' : '',
        why: phase === 'right' || phase === 'reveal' ? q?.why(input) ?? '' : '',
      }
    } catch {
      return { ...status, canCheck: false, offers: [], rightWords: '', why: '', note: 'This question stopped working. Start over or open another lesson.' }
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
      if (v.phase === 'reveal') {
        const tail = Math.max(...this.pages.map(p => p.visit.repeat))
        page.visit = fresh(doc, q, true, tail + 1)
      } else if (v.phase === 'right' || v.phase === 'read') {
        const elapsed = this.elapsed
        v.phase = 'passed'
        if (!this.current) this.spent = elapsed
      }
      return
    }
    if (!q) return
    if (action.type === 'try-again' && v.phase === 'hint') {
      if (q.retry) v.answer = q.retry(input, v.answer)
      v.phase = 'ask'
      v.note = ''
      return
    }
    if (action.type === 'show-answer' && (v.phase === 'ask' || v.phase === 'hint')) {
      if (q.reveal) v.answer = q.reveal(input, v.answer)
      v.phase = 'reveal'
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
    v.note = verdict.note ?? ''
    if (verdict.outcome === 'right') v.phase = 'right'
    else if (v.misses < 2) {
      v.misses++
      v.phase = 'hint'
    } else {
      if (q.reveal) v.answer = q.reveal(input, v.answer)
      v.misses++
      v.phase = 'reveal'
    }
  }
}

export type LessonReading = ReturnType<LessonEngine['read']>
