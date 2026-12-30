// What a subject brings to the course rules: the pages it is learned by, the words its writers use without noticing, and
// its own notation, which a question may use only once a page has explained it. Each subject is one file beside this one
// that calls registerSubject, so a new subject plugs in without a change anywhere else (plan/authoring/DESIGN.md, section
// 11). Its teaching for an AI is Markdown: a section in packages/mcp/directions/subjects.md and topic files beside it.
import type { Level } from '../level.js'

export type Tier = 'basic' | 'later'
/** One piece of a subject's notation: a keyword, a sign, a way of writing. */
export interface Term {
  /** As the warning names it. */ name: string
  /** Where it stands in the notation. */ find: RegExp
  tier: Tier
  /** How words that explain it name it. Without one, its own name as a word. false when its name is an everyday word,
   *  like "if" or "for": then only a page that shows it in use explains it. */
  says?: RegExp | false
}
/** How a subject writes what a learner reads or works with: code in a program or in backticks, maths between $ signs. */
export interface Notation {
  terms: readonly Term[]
  /** The parts of a sentence in the notation: what is in backticks, or between $ signs. */
  marked: RegExp
  /** Fields that are notation whole, like a program. */
  fields: ReadonlySet<string>
  /** What is left out before looking: the lines every program has, which a first lesson names for later. */
  drop?: RegExp
}
export interface SubjectTeaching {
  /** Its key in plan.ts, or "puzzles" for clue puzzles of any subject. */
  key: string
  /** The page kinds it is learned by, best first, with what the learner does on each. */
  pages: readonly (readonly [kind: string, does?: string])[]
  /** Words its writers use without noticing, which a learner new to it may not know. */
  special?: readonly string[]
  /** The special words that a level brings along. */
  known?: (level: Level) => readonly string[]
  /** Its notation for this topic, or none: then nothing is checked for it. */
  notation?: (topic: string) => Notation | undefined
  /** The tiers of its notation that a learner at this level may know already. */
  assumes?: (level: Level) => readonly Tier[]
  /** How a course in it ends: the learner's own project, as this subject's pages can check it. */
  ending?: string
  /** What a learner does in the first seconds of a course, before any word is named. */
  firstTry?: string
}

const SUBJECTS = new Map<string, SubjectTeaching>()
/** Adds a subject, or puts a new definition in place of one. */
export function registerSubject(subject: SubjectTeaching): SubjectTeaching {
  SUBJECTS.set(subject.key, subject)
  return subject
}
export const subjectTeaching = (key: string): SubjectTeaching | undefined => SUBJECTS.get(key)
export const registeredSubjects = (): readonly SubjectTeaching[] => [...SUBJECTS.values()]

/** The levels at which someone has done a subject before: they bring its basics, and past school, all of it. */
export const BY_LEVEL: Record<Level, readonly Tier[]> = {
  elementary: [], 'middle-school': [], 'high-school': [], beginner: [],
  intermediate: ['basic'], university: ['basic', 'later'], advanced: ['basic', 'later'], professional: ['basic', 'later'],
}
