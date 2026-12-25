// Which run a call belongs to: what one AI connection changed in one course on one day (UTC), which undo_run takes back.
//
// Nothing a host sends says which chat a call is from. From 2026-07-28 there are no sessions, and before that ChatGPT
// started a new one for every call. So undo_run never picks a run by itself: every change answers with its run, the AI
// sends that back, and the answer says how much a day's run holds. A chat that goes past midnight is two runs, which
// takes back too little and never too much.
//
// A session, where a host starts one, only remembers what the host said when it connected. The server keeps nothing:
// the id says it all, so a deploy, a restart or a second server never ends a conversation.
import { createHash, randomUUID } from 'node:crypto'
import { APP_NAMES, type AppName } from './apps.ts'

/** What the host said when it connected: whether it shows MCP Apps cards, and which app it is, when that is one we know. */
export interface Session { id: string; drawsCards: boolean; app: AppName | null }

const SHAPE = new RegExp(`^syn1-(card|text)(?:-(${APP_NAMES.join('|')}))?-[0-9a-f]{32}$`)

export function newSession(drawsCards: boolean, app: AppName | null = null): Session {
  return { id: ['syn1', drawsCards ? 'card' : 'text', ...(app ? [app] : []), randomUUID().replaceAll('-', '')].join('-'), drawsCards, app }
}

export function readSession(id: string): Session | null {
  const match = SHAPE.exec(id)
  return match && { id, drawsCards: match[1] === 'card', app: (match[2] as AppName | undefined) ?? null }
}

export const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 32)

/** A call that names no course changes none, except the older create_course: making that course is a run of its own. */
export function dayRunOf(connectionId: string, courseId: unknown, now = new Date()): string {
  return typeof courseId === 'string' ? `day_${hash(`${connectionId} ${courseId} ${now.toISOString().slice(0, 10)}`)}` : `made_${hash(randomUUID())}`
}
export const isDayRun = (runId: unknown) => typeof runId === 'string' && runId.startsWith('day_')
