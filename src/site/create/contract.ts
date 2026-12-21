// The pieces Syntax Create's parts share: saved drafts and AI names.
import type { CourseDoc } from '@syntax-platform/course'

export type AiName = 'chatgpt' | 'gemini' | 'claude'

export interface Ask {
  /** The learner's own words, kept for older saved drafts. */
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
  /** Present once the course has content. */
  course?: CourseDoc
  /** Marks by page id. */
  marks: Record<string, Mark>
  /** Earlier versions, newest last, so a change can be undone. */
  past: CourseDoc[]
  createdAt: number
  changedAt: number
  /** Set once it is in the Library. */
  libraryId?: string
  /** Pages from an older draft that could not be used. */
  left?: { what: string; why: string }[]
}

export interface DraftStore {
  list(): Draft[]
  get(id: string): Draft | undefined
  start(ask: Ask, ai: AiName): Draft
  save(draft: Draft): { ok: true } | { ok: false; say: string }
  remove(id: string): { undo(): void }
  subscribe(listener: () => void): () => void
}
