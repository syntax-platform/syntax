// What an admin can ask of Syntax: every question and every change, once, for the portal (/api/admin) and for the
// admin MCP (/mcp/admin). The website reads the answers' types from here, so this file needs nothing but zod.
import { z } from 'zod'

const person = z.string().min(1).max(64).describe('The personId, as find_people gives it.')
const course = z.string().min(1).max(100).describe('The courseId, as find_courses gives it.')
const reason = z.string().trim().min(3).max(300).describe('Why, in one plain sentence. It is kept in the record, and the person it is about may read it.')
const page = { limit: z.number().int().min(1).max(50).default(25), offset: z.number().int().min(0).max(100_000).default(0) }
const q = z.string().trim().max(100).optional().describe('Words to look for.')
const yes = z.boolean()

/** The longest ban an admin's AI may give by itself. */
export const AI_BAN_DAYS = 7

export const READS = {
  overview: {
    does: 'How Syntax is doing: people, active people, lessons finished, courses, AI apps, what is waiting for an admin, and the server.',
    input: z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]).default(30) }),
  },
  find_people: {
    does: 'Find accounts by maker name or personId, last seen first.',
    input: z.object({ q, show: z.enum(['everyone', 'makers', 'admins', 'banned']).default('everyone'), ...page }),
  },
  read_person: { does: 'One account: what it made, what it learned, its AI apps, and what admins did about it.', input: z.object({ personId: person }) },
  find_courses: {
    does: 'Find courses, newest change first. "waiting" is published courses whose latest release no admin has looked at.',
    input: z.object({ q, show: z.enum(['published', 'waiting', 'taken_down', 'drafts', 'all']).default('published'), ...page }),
  },
  inspect_course: { does: 'Read a published course as its learners see it, to review it.', input: z.object({ courseId: course }) },
  list_reports: { does: 'Problems people reported, newest first.', input: z.object({ show: z.enum(['open', 'done']).default('open'), ...page }) },
  list_actions: { does: 'The record: everything admins and their AIs changed, newest first.', input: z.object({ ...page }) },
  list_requests: { does: 'What admins\' AIs asked for that is waiting for an admin to agree in the portal.', input: z.object({}) },
} as const

/**
 * `ai` says what an admin's AI may do with it: `now`, `ask` (an admin must agree in the portal), or `never`.
 * `owner`: only an owner of Syntax may.
 */
export const CHANGES = {
  approve_course: { does: 'Say a published course\'s latest release is fine, so it stops waiting.', input: z.object({ courseId: course }), ai: 'now' },
  take_down_course: { does: 'Take a course out of Community. Its maker keeps it and is told why. Can be undone.', input: z.object({ courseId: course, reason }), ai: 'now' },
  put_back_course: { does: 'Put a taken down course back in Community.', input: z.object({ courseId: course }), ai: 'now' },
  ban_person: {
    does: `Stop an account from making, sharing and using AI, and hide what it published. It can still learn. Up to ${AI_BAN_DAYS} days happens at once; longer, or with no end, waits for the admin to agree.`,
    input: z.object({
      personId: person, reason,
      days: z.number().int().min(1).max(3650).optional().describe('How long. Left out, the ban has no end.'),
    }),
    ai: (input: { days?: number }) => (input.days !== undefined && input.days <= AI_BAN_DAYS ? 'now' : 'ask'),
  },
  lift_ban: { does: 'End a ban now.', input: z.object({ personId: person }), ai: 'now' },
  disconnect_ai: { does: 'Disconnect every AI app an account connected. The person can connect them again.', input: z.object({ personId: person, reason }), ai: 'now' },
  finish_report: { does: 'Mark a problem report as dealt with, or open it again.', input: z.object({ reportId: z.string().max(100), done: yes.default(true) }), ai: 'now' },
  set_official: { does: 'Give an account the official check, or take it away.', input: z.object({ personId: person, official: yes }), ai: 'ask' },
  erase_person: { does: 'Delete an account and everything it made, for good. This cannot be undone.', input: z.object({ personId: person, reason }), ai: 'ask', owner: true },
  set_admin: { does: 'Make an account an admin, or stop it being one.', input: z.object({ personId: person, admin: yes }), ai: 'never', owner: true },
  undo_action: { does: 'Undo one entry of the record, when nothing newer replaced it.', input: z.object({ actionId: z.string().max(100) }), ai: 'now' },
} as const

export type ReadName = keyof typeof READS
export type ChangeName = keyof typeof CHANGES
export type Gate = 'now' | 'ask' | 'never'
export type Power = 'owner' | 'admin'

export interface Paged<T> { items: T[]; total: number }

export interface PersonRow {
  personId: string
  /** The maker name, when they chose one. */
  name: string | null
  /** From sign-in, for the portal only: an AI is never given it. */
  account?: { name: string | null; email: string | null; picture: string | null }
  official: boolean
  power: Power | null
  joinedAt: number
  lastSeenAt: number | null
  bannedUntil: number | null
  /** The ban has no end. */
  bannedForever: boolean
  banReason: string | null
  courses: number
  lessonsFinished: number
}

export interface CourseRow {
  courseId: string
  name: string
  subject: string | null
  maker: { personId: string; name: string | null; official: boolean }
  status: 'published' | 'taken_down' | 'draft'
  waiting: boolean
  takenDownReason: string | null
  lessons: number | null
  release: number | null
  publishedAt: number | null
  updatedAt: number
  /** People who have it in their Library. */
  learners: number
}

export interface ActionRow {
  actionId: string
  at: number
  admin: string
  /** It was the admin who is asking, or their AI. */
  mine: boolean
  /** The AI that did it, or that asked for it. */
  aiName: string | null
  /** An admin agreed to it in the portal, or did it there. */
  byHand: boolean
  action: string
  /** For what can be given or taken, that it was given; for a report, that it was finished. */
  on: boolean | null
  target: { kind: 'person' | 'course' | 'report'; id: string; name: string | null }
  reason: string | null
  /** It can still be undone. */
  canUndo: boolean
  undone: boolean
}

export interface RequestRow {
  requestId: string
  askedAt: number
  expiresAt: number
  aiName: string
  action: ChangeName
  targetName: string | null
  input: Record<string, unknown>
}

export interface ReportRow {
  reportId: string
  receivedAt: number
  done: boolean
  /** The person's own words, when they wrote any. */
  words: string | null
  page: string | null
  version: string | null
  /** The lines of their log, oldest first. */
  lines: string[]
}

export interface PersonAnswer {
  person: PersonRow
  courses: CourseRow[]
  connections: { name: string; scope: 'courses' | 'admin'; channel: 'stable' | 'beta'; since: number; lastUsedAt: number | null }[]
  actions: ActionRow[]
  /** The days of the last 90 they were here. */
  days: string[]
}

export interface InspectAnswer {
  course: CourseRow
  /** The latest release. Null for a draft, which is its maker's own. */
  release: { number: number; note: string | null; document: { lessons: { name: string; pages: { id: string; kind: string; title?: string; input: unknown }[] }[] } & Record<string, unknown> } | null
}

/** A number now, and in the same length of time before it. */
export interface Compared { now: number; before: number }

export interface OverviewAnswer {
  people: { total: number; joined: Compared; active: Compared; today: number; makers: number; banned: number }
  lessons: Compared
  courses: { published: number; drafts: number; made: Compared }
  ai: { connected: number; active: Compared; apps: { name: string; people: number }[] }
  waiting: { courses: number; reports: number; requests: number }
  days: { day: string; active: number; joined: number; lessons: number }[]
  top: { courseId: string; name: string; people: number; lessons: number }[]
  server: { databaseBytes: number; memoryBytes: number; upSeconds: number; commit: string | null }
}

export interface ReadAnswers {
  overview: OverviewAnswer
  find_people: Paged<PersonRow>
  read_person: PersonAnswer
  find_courses: Paged<CourseRow>
  inspect_course: InspectAnswer
  list_reports: Paged<ReportRow>
  list_actions: Paged<ActionRow>
  list_requests: Paged<RequestRow>
}
/** A change either happened, or now waits for an admin. */
export type ChangeAnswer = { done: true; actionId: string; canUndo: boolean } | { done: false; requestId: string }
