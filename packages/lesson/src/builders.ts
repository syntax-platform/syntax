// The course-authoring surface (spec 09 section 3.2). Object arguments everywhere. The builders
// only fill defaults and never throw: `syntax check` validates the result and reports every
// problem with a catalogued code, so one typo cannot hide the rest.
import type {
  AttemptPolicy, BlockNode, ContentPage, Course, ExplanationStep, Id, Lesson, LessonEntry,
  LessonKind, PageNode, ProblemPage, Rich, Unit,
} from './model.ts'

export function defineCourse(course: { units: Unit[]; policy?: Partial<AttemptPolicy> }): Course {
  return { units: course.units, ...(course.policy ? { policy: course.policy } : {}) }
}

export function unit(u: { id: Id; title: string; label?: string; lessons: LessonEntry[] }): Unit {
  return { id: u.id, title: u.title, ...(u.label ? { label: u.label } : {}), lessons: u.lessons }
}

export function lesson(l: {
  id: Id
  title: string
  subtitle?: string
  kind?: LessonKind
  minutes?: number
  color?: string
}): LessonEntry {
  return { ...l, kind: l.kind ?? 'lesson' }
}

export function defineLesson(l: { pages: PageNode[]; checks?: PageNode[]; policy?: Partial<AttemptPolicy> }): Lesson {
  return { pages: l.pages, checks: l.checks ?? [], ...(l.policy ? { policy: l.policy } : {}) }
}

/** A page of content: text, figures, worked examples. */
export function page(p: { id: Id; blocks: BlockNode[]; draw?: boolean }): ContentPage {
  return { kind: 'page', id: p.id, blocks: p.blocks, ...(p.draw ? { draw: true } : {}) }
}

/** A graded problem: a prompt, one answer block, and an explanation. */
export function problem(p: {
  id: Id
  prompt: Rich
  answer: BlockNode
  explanation: Rich | ExplanationStep[]
  figure?: BlockNode
  hints?: Rich[]
  nudge?: Rich
  draw?: boolean
}): ProblemPage {
  return { kind: 'problem', ...p }
}
