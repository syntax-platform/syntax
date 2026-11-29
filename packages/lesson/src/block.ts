// The block contract (DECISIONS 15, spec 09 section 4.4, spec 04 section 5).
//
// Author tier: about ten fields. defineBlock({ id, title, description, props, state, initial,
// solution, grade, describe, examples }) in block.ts, and blockView(block, View) in view.tsx.
// Official tier: official libraries may add fine-grained actions (actions + apply + solve),
// isReady, onRetry, lint, a11y, version and upgrades.
//
// block.ts never imports React, so every block is graded and tested in Node.
import type { z } from 'zod'
import type { ComponentType } from 'react'
import type { BlockNode, Id, ProblemPhase, Rich, SoundCue } from './model.ts'

// ----- Grades -----

export type Grade =
  /** Not gradeable yet (format error, incomplete). Does not cost an attempt. */
  | { kind: 'invalid'; message: Rich }
  | {
      kind: 'scored'
      correct: boolean
      /** 0 to 1. Correct means score 1 (the runner checks it). */
      score: number
      feedback?: Rich
      /** Per-target marks for the view, keyed by scene names, for example { 'choice:b': 'incorrect' }. */
      marks?: Record<string, 'correct' | 'incorrect' | 'missing'>
    }

export const correct = (feedback?: Rich): Grade => ({ kind: 'scored', correct: true, score: 1, ...(feedback ? { feedback } : {}) })
export const wrong = (feedback?: Rich, marks?: Record<string, 'correct' | 'incorrect' | 'missing'>): Grade =>
  ({ kind: 'scored', correct: false, score: 0, ...(feedback ? { feedback } : {}), ...(marks ? { marks } : {}) })
export const partial = (score: number, feedback?: Rich): Grade =>
  ({ kind: 'scored', correct: false, score: Math.max(0, Math.min(1, score)), ...(feedback ? { feedback } : {}) })
export const invalid = (message: Rich): Grade => ({ kind: 'invalid', message })

export interface GradeContext {
  attempt: number
  isCheck: boolean
}

// ----- Scene description (for agents, tests and screen readers) -----

export interface SceneNode {
  role: string
  name?: string
  label?: string
  value?: string | number | [number, number]
  flags?: string[]
  children?: SceneNode[]
}

/** Plain sentences are enough unless custom actions name targets; then return a SceneNode. */
export type Scene = string[] | SceneNode

export interface SceneView {
  phase: ProblemPhase
}

// ----- The definition -----

type ActionMap = Record<string, z.ZodObject>
type ActionOf<A extends ActionMap> = { [K in keyof A]: { type: K } & z.output<A[K]> }[keyof A]

export interface BlockExample<PIn, S> {
  name: string
  props: PIn
  /** Wrong answers and the feedback they must produce. Graded blocks need at least one. */
  wrong?: Array<{ state: S; feedback?: string }>
}

export interface LintIssue {
  level: 'error' | 'warning'
  code: string
  path: (string | number)[]
  message: string
  fix: string
}

export interface BlockDefinition<
  P extends z.ZodType = z.ZodType,
  S extends z.ZodType = z.ZodType,
  A extends ActionMap = ActionMap,
> {
  /** Local id ("number-dial"); the host registers it as "<extension id>:number-dial". Official blocks use "syntax:<id>". */
  id: string
  title: string
  description: string
  props: P
  examples: BlockExample<z.input<P>, z.output<S>>[]

  // Figures and answers: what the learner changes. Saved automatically, so resume just works.
  state?: S
  initial?(props: z.output<P>): z.output<S>
  describe?(props: z.output<P>, state: z.output<S> | undefined, view: SceneView): Scene

  // Answers: having grade makes the block an answer block.
  grade?(props: z.output<P>, state: z.output<S>, ctx: GradeContext): Grade
  solution?(props: z.output<P>): z.output<S>

  // Optional, with safe defaults.
  /** Default: the state differs from initial(). */
  isReady?(props: z.output<P>, state: z.output<S>): boolean
  /** Default: keep the state. */
  onRetry?(props: z.output<P>, state: z.output<S>): z.output<S>
  /** Major version of the props. Default 1. */
  version?: number
  upgrades?: Record<number, (old: unknown) => unknown>

  // Official tier.
  actions?: A
  apply?(props: z.output<P>, state: z.output<S>, action: ActionOf<A>): z.output<S>
  solve?(props: z.output<P>): ActionOf<A>[]
  lint?(props: z.output<P>): LintIssue[]
  a11y?: { keyboard: string; screenReader: string; motion?: string }
}

export type BlockRole = 'content' | 'figure' | 'answer'

/** Inferred, never written: grade means answer, state without grade means figure, neither means content. */
export function blockRole(definition: Pick<BlockDefinition, 'grade' | 'state'>): BlockRole {
  return definition.grade ? 'answer' : definition.state ? 'figure' : 'content'
}

/** defineBlock returns the content factory: numberDial({ target: 7 }) makes a lesson node. */
export interface BlockFactory<P extends z.ZodType = z.ZodType, S extends z.ZodType = z.ZodType, A extends ActionMap = ActionMap> {
  (props: z.input<P>, options?: { id?: Id }): BlockNode<z.input<P>>
  readonly definition: BlockDefinition<P, S, A>
}

export function defineBlock<P extends z.ZodType, S extends z.ZodType = z.ZodType, A extends ActionMap = ActionMap>(
  definition: BlockDefinition<P, S, A>,
): BlockFactory<P, S, A> {
  const version = definition.version ?? 1
  const factory = (props: z.input<P>, options?: { id?: Id }): BlockNode<z.input<P>> => ({
    block: definition.id,
    v: version,
    props,
    ...(options?.id ? { id: options.id } : {}),
  })
  return Object.assign(factory, { definition })
}

// ----- The view half -----

export interface BlockContext {
  extensionId: string
  lessonId: Id
  pageId: Id
  blockId: Id
  theme: 'light' | 'dark'
  reducedMotion: boolean
  sound(cue: SoundCue): void
  /** Resolve a course asset path to a URL (spec DECISIONS G11: asset access is async). */
  asset(path: string): Promise<string>
}

export interface BlockViewProps<P, S, Act = never> {
  props: P
  state: S
  /** React vocabulary. In dev and test every value is checked against the state schema. */
  setState(next: S): void
  /** Present when the block declares custom actions. */
  act: [Act] extends [never] ? undefined : (action: Act) => void
  phase: ProblemPhase
  /** Precomputed: true when the answer is final and the view must not change it. */
  locked: boolean
  grade?: Grade
  /** Present in the incorrect and revealed phases, so the view can show the right answer. */
  solution?: S
  /** False while another surface has focus; ignore global keys. */
  active: boolean
  ctx: BlockContext
}

export interface RegisteredBlock<P extends z.ZodType = z.ZodType, S extends z.ZodType = z.ZodType, A extends ActionMap = ActionMap> {
  readonly definition: BlockDefinition<P, S, A>
  readonly View: ComponentType<BlockViewProps<z.output<P>, z.output<S>, ActionOf<A>>>
}

/** Attaches the view to a block. view.tsx default-exports the result. */
export function blockView<P extends z.ZodType, S extends z.ZodType, A extends ActionMap>(
  block: BlockFactory<P, S, A>,
  View: ComponentType<BlockViewProps<z.output<P>, z.output<S>, ActionOf<A>>>,
): RegisteredBlock<P, S, A> {
  return { definition: block.definition, View }
}
