// The course model (spec 04 section 3, simplified by spec 09 section 3 and DECISIONS 16 and 17).
// A course is units of lessons; a lesson is pages then checks; a page holds blocks and at most
// one problem. Everything here is plain data, so it is checked in Node and saved as JSON.

/** Lowercase kebab-case, unique where it is used, permanent once published (progress keys on it). */
export type Id = string

/** Text a learner reads. Plain text in S0.5. */
export type Rich = string

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export type LessonKind = 'lesson' | 'review' | 'catch-up' | 'practice' | 'mock'

/** One block placed in a page. `block` is a local block id or a qualified one ("syntax:choice"). */
export interface BlockNode<P = unknown> {
  block: string
  /** The block version the props were written for, frozen when the node is made. */
  v: number
  props: P
  /** Optional stable id within the page; defaults to the block's position. */
  id?: Id
}

export interface ExplanationStep {
  text: Rich
  figure?: BlockNode
}

export interface ContentPage {
  kind: 'page'
  id: Id
  blocks: BlockNode[]
  draw?: boolean
}

export interface ProblemPage {
  kind: 'problem'
  id: Id
  prompt: Rich
  answer: BlockNode
  /** Required for graded problems (LESSON_EXPLANATION_MISSING otherwise). */
  explanation: Rich | ExplanationStep[]
  figure?: BlockNode
  hints?: Rich[]
  nudge?: Rich
  draw?: boolean
}

export type PageNode = ContentPage | ProblemPage

export type ProblemPhase = 'answering' | 'retry' | 'correct' | 'incorrect' | 'revealed'

export interface AttemptPolicy {
  /** Attempts before a problem is final. Original: lesson pages 3, checks 1 (GeoLessonPlayer.tsx:700-707, :650). */
  maxAttempts: number
  /** "Why?" is offered during retry after this many misses. Original: 2 (:949, :1794). */
  explanationAfterAttempts: number
  reveal: 'never' | 'after-final' | 'anytime'
  hints: boolean
}

export const LESSON_POLICY: AttemptPolicy = { maxAttempts: 3, explanationAfterAttempts: 2, reveal: 'after-final', hints: true }
export const CHECK_POLICY: AttemptPolicy = { maxAttempts: 1, explanationAfterAttempts: 1, reveal: 'after-final', hints: false }

export interface Lesson {
  pages: PageNode[]
  checks: PageNode[]
  policy?: Partial<AttemptPolicy>
}

export interface LessonEntry {
  id: Id
  title: string
  subtitle?: string
  kind: LessonKind
  minutes?: number
  color?: string
}

export interface Unit {
  id: Id
  title: string
  label?: string
  lessons: LessonEntry[]
}

/** The outline. Name, description, icon and cover live only in syntax.json (spec 09 section 3.3). */
export interface Course {
  units: Unit[]
  policy?: Partial<AttemptPolicy>
}

export type SoundCue =
  | 'correct' | 'incorrect' | 'hint' | 'continue' | 'lesson-complete' | 'skill-check-failed' | 'course-complete'
  | 'drag-started' | 'drag-released' | 'highlight-node' | 'toggle-on' | 'toggle-off' | 'lightweight-choice' | 'grid-snap'

/** What a finished lesson reports. The host computes it; nothing self-reports a pass (LESSONS-LEARNED 19). */
export interface LessonResult {
  lessonId: Id
  correctChecks: number
  totalChecks: number
  missedCheckIds: Id[]
  revealed: number
  durationMs: number
}

/** Where a learner is in a lesson, saved after every change (separate from completion, DECISIONS 45). */
export interface LessonSnapshot {
  lessonId: Id
  pageId: Id
  section: 'pages' | 'checks'
  pages: Record<Id, {
    phase: ProblemPhase
    attempts: number
    /** Per block: version and props hash it was saved against. A mismatch drops that block's state only. */
    blocks: Record<Id, { v: number; propsHash: string; state: unknown }>
  }>
  updatedAt: number
}
