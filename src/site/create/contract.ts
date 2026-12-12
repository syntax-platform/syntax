// The pieces Syntax Create's parts share: what the learner asked for, the message written for their AI,
// what came back, and the saved draft.
import type { CourseDoc } from '@syntax-platform/course'

export type AiName = 'chatgpt' | 'gemini' | 'claude'

export interface Ask {
  /** The learner's own words, never rewritten. */
  words: string
  who: 'me' | 'friend' | 'class'
  length: 'ten-minutes' | 'half-hour' | 'unit'
}

export type MarkKind = 'too-hard' | 'too-easy' | 'looks-wrong' | 'more-like-this'

export interface Mark {
  kind: MarkKind
  note?: string
}

export interface Draft {
  id: string
  ask: Ask
  ai: AiName
  /** Absent until an answer has been pasted. */
  course?: CourseDoc
  /** Marks by page id. */
  marks: Record<string, Mark>
  /** Earlier versions, newest last, so a change can be undone. */
  past: CourseDoc[]
  createdAt: number
  changedAt: number
  /** Set once it is in the Library. */
  libraryId?: string
  /** Pages from the last answer that could not be used, each with why. */
  left?: { what: string; why: string }[]
  /** The message that asks the same chat for those pages again. */
  fixMessage?: string
}

/** What came back from the AI, read as kindly as possible. */
export type Answer =
  | {
      ok: true
      course: CourseDoc
      mended: string[]
      /** Pages left out because they could not be used, each with why. */
      left?: { what: string; why: string }[]
      /** A message for the same chat that asks for the left-out pages again. */
      fixMessage?: string
    }
  | {
      ok: false
      why: 'empty' | 'not-a-course' | 'cut-off' | 'needs-fixing'
      /** One plain sentence for the learner. */
      say: string
      /** A message to paste into the same chat that gets a better answer. */
      fixMessage: string
    }

export interface MessageWriter {
  first(ask: Ask): string
  change(course: CourseDoc, marks: Record<string, Mark>): string
  read(pasted: string, before?: CourseDoc): Answer
}

export interface DraftStore {
  list(): Draft[]
  get(id: string): Draft | undefined
  start(ask: Ask, ai: AiName): Draft
  save(draft: Draft): { ok: true } | { ok: false; say: string }
  remove(id: string): { undo(): void }
  subscribe(listener: () => void): () => void
}
