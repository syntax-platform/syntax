// What Syntax knows about a person's AIs: which are connected, what each is doing, and how to undo it.
// Every screen reads these types; JobState and JobPlace come from @syntax-platform/course/actions.
import type { JobPlace, JobState } from '@syntax-platform/course/actions'

export type { JobPlace, JobState }

export interface AiConnection {
  id: string
  /** The name the AI app gave when it connected, such as "Claude". */
  name: string
  allowedAt: number
  lastUsedAt: number | null
  /** The AI has a session open with Syntax right now (the server knows). Missing from older servers: not shown. */
  connected?: boolean
  connectedSince?: number | null
  /** When the AI last called Syntax. After IDLE_AFTER_MS with no call, a connected AI reads as Idle. */
  lastCallAt?: number | null
}

/** A connection Syntax removed because it stopped working (no token left and long unused). The person is told once. */
export interface RemovedConnection {
  id: string
  name: string
  removedAt: number
}

/** Where in a course something happened. The course id is the server's. */
export interface Place {
  courseId: string
  courseName: string
  lessonId?: string
  lessonName?: string
  pageId?: string
  /** Its place in the lesson, counted from 1. Missing once the page is gone. */
  pageNumber?: number
}

export interface AiStep {
  id: string
  /** One plain line, such as "Added a page". */
  words: string
  place: Place
  at: number
  /** This step made the whole course, so undoing the job takes the course away. */
  madeCourse: boolean
}

export interface AiJob {
  id: string
  aiName: string
  /** 'stopped' is a job that went quiet or had its connection revoked before finishing. */
  state: JobState
  /** The AI's own latest line about the job, when it sends one. */
  line: string | null
  startedAt: number
  lastAt: number
  /** Newest first. */
  steps: AiStep[]
  /** Only the person whose AI did the job may undo it. */
  canUndo: boolean
  undone: boolean
}

/** Another person with the course open. The server gives no names yet. */
export interface PersonHere {
  clientId: string
}

export interface Activity {
  /** Newest first. */
  jobs: AiJob[]
  /** Other people by course id, for the courses being watched live. */
  people: Record<string, PersonHere[]>
  /** False while the live link is down and being tried again. */
  live: boolean
}

export type ProblemKind = 'not-set-up' | 'signed-out' | 'offline' | 'failed'
export type Result<T> = { ok: true; value: T } | { ok: false; why: ProblemKind; say: string }

export interface UndoOutcome {
  undone: number
  /** One plain reason for each course that was left as it is. */
  kept: string[]
}

/** Where the facts come from: the course server. */
export interface AiSource {
  connections(): Promise<Result<{ list: AiConnection[]; removed: RemovedConnection[] }>>
  disconnect(id: string): Promise<Result<null>>
  undo(job: AiJob): Promise<Result<UndoOutcome>>
  /** Calls back with everything known, each time something changes, until stopped. */
  watch(onChange: (activity: Activity) => void): () => void
}
