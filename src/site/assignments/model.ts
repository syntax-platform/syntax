// An assignment's question and the paper it is done on. It is not a lesson: nothing here is checked, scored or counted
// as progress.
import type { Row } from '../lesson/parts/maths/maths'
import type { Mark } from './drawing/shapes'

export const GROUNDS = ['grid', 'lines', 'plain'] as const
export type Ground = (typeof GROUNDS)[number]

export interface MathsBlock { id: string; kind: 'maths'; entry: Row }
export interface WordsBlock { id: string; kind: 'words'; text: string }
/** `wide` and `high` are in squares. */
export interface DrawingBlock { id: string; kind: 'drawing'; wide: number; high: number; ground: Ground; marks: Mark[] }
export type Block = MathsBlock | WordsBlock | DrawingBlock
export type BlockKind = Block['kind']

export interface PlanStep { id: string; text: string; done: boolean }
export interface Paper { plan: PlanStep[]; planShut: boolean; blocks: Block[] }

/** The part of a picture that is the question, in the picture's own pixels, and how large the whole picture is. */
export interface Part { x: number; y: number; w: number; h: number; wide: number; high: number }

export interface Question {
  id: string
  /** The account that made it. Nobody else on this device sees it. */
  who: string
  /** The assignment it is part of. None: it is one by itself, as every question was at first. */
  assignment?: string
  /** What the teacher calls it there, such as 2 or 4b. */
  number?: string
  /** The assignment's name, the same on each of its questions. */
  name: string
  words: string
  /** The id of its picture, which is kept by itself: it is large, and the paper is written down often. */
  picture: string | null
  /** Only this much of the picture is the question. The rest is kept, so the frame can be moved. None: all of it. */
  part?: Part | null
  paper: Paper
  madeAt: number
  changedAt: number
}

export const newId = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)

// ---- The questions of one assignment -------------------------------------------------------------------

export interface Assignment { id: string; name: string; questions: Question[]; changedAt: number }

export const assignmentOf = ({ id, assignment }: Question): string => assignment ?? id
export const numberOf = ({ number }: Question): string => number || '1'

const byNumber = new Intl.Collator('en', { numeric: true })
/** As the teacher numbers them, whichever was put in first. */
export const inOrder = (questions: readonly Question[]): Question[] =>
  [...questions].sort((a, b) => byNumber.compare(numberOf(a), numberOf(b)) || a.madeAt - b.madeAt)

/** The one worked on last leads, and an assignment takes its name from the question that was changed last. */
export function assignmentsOf(questions: readonly Question[]): Assignment[] {
  const all = new Map<string, Question[]>()
  for (const one of [...questions].sort((a, b) => b.changedAt - a.changedAt)) all.set(assignmentOf(one), [...(all.get(assignmentOf(one)) ?? []), one])
  return [...all].map(([id, of]) => ({ id, name: of[0]!.name, changedAt: of[0]!.changedAt, questions: inOrder(of) }))
}

/** Where an assignment opens: the question last worked on, or its first. */
export const whereToOpen = (questions: readonly Question[]): Question | undefined =>
  questions.filter(one => !isUntouched(one.paper)).sort((a, b) => b.changedAt - a.changedAt)[0] ?? questions[0]

/** What the question after these is most likely called: 5 after 4, and 4c after 4b. */
export function nextNumber(questions: readonly Question[]): string {
  const last = questions.length ? numberOf(inOrder(questions).at(-1)!) : '0'
  const [, count, letter] = /^(\d+)([a-y]?)$/i.exec(last) ?? []
  if (!count) return String(questions.length + 1)
  return letter ? count + String.fromCharCode(letter.charCodeAt(0) + 1) : String(Number(count) + 1)
}

/** Squares across: a phone's drawing has fewer, so that each is as large as a finger needs. */
export const WIDE = { desk: 24, phone: 14 } as const
export const HIGH = 14

export function newBlock(kind: BlockKind, phone = false): Block {
  const id = newId()
  if (kind === 'maths') return { id, kind, entry: [] }
  if (kind === 'words') return { id, kind, text: '' }
  return { id, kind, wide: phone ? WIDE.phone : WIDE.desk, high: HIGH, ground: 'grid', marks: [] }
}
export const newStep = (): PlanStep => ({ id: newId(), text: '', done: false })
export const newPaper = (): Paper => ({ plan: [newStep()], planShut: false, blocks: [newBlock('maths')] })

export const isBlank = (block: Block): boolean =>
  block.kind === 'maths' ? !block.entry.length : block.kind === 'words' ? !block.text.trim() : !block.marks.length
/** Whether anything at all has been done on it. */
export const isUntouched = ({ plan, blocks }: Paper): boolean => plan.every(step => !step.text.trim()) && blocks.every(isBlank)

// ---- Changing the blocks -------------------------------------------------------------------------

export function putAfter(blocks: readonly Block[], after: string | null, block: Block): Block[] {
  const at = after === null ? blocks.length : blocks.findIndex(one => one.id === after) + 1
  return [...blocks.slice(0, at), block, ...blocks.slice(at)]
}
export function moveBy(blocks: readonly Block[], id: string, by: 1 | -1): Block[] {
  const at = blocks.findIndex(one => one.id === id), to = at + by
  if (at < 0 || to < 0 || to >= blocks.length) return [...blocks]
  const next = [...blocks]
  ;[next[at], next[to]] = [next[to]!, next[at]!]
  return next
}

/** A question of our own to try it on. */
export const EXAMPLE = {
  name: 'Try It: A Tent Rope',
  number: '1',
  words: 'On a map of a campsite, a straight rope runs from peg A(−4, 1) to peg B(2, 5). A lamp is tied to it exactly halfway between A and B. A second straight rope goes out from the lamp at a right angle to the first.\n\na) Find the point where the lamp is.\nb) Find the equation of the line along the second rope.\nc) Draw both ropes on a grid, and check that they meet at a right angle at the lamp.',
}
