// How the portal says things: numbers, times, and what an admin did.
import type { ActionRow, ChangeName, Compared, PersonRow, RequestRow } from './contract'

const DAY = 86_400_000
const number = new Intl.NumberFormat(undefined)
const ago = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export const count = (value: number) => number.format(value)
export const counted = (value: number, one: string, many = `${one}s`) => `${count(value)} ${value === 1 ? one : many}`

export function since(time: number, now = Date.now()): string {
  const gone = Math.max(0, now - time)
  if (gone < 60_000) return 'just now'
  if (gone < 3_600_000) return ago.format(-Math.floor(gone / 60_000), 'minute')
  if (gone < DAY) return ago.format(-Math.floor(gone / 3_600_000), 'hour')
  if (gone < 30 * DAY) return ago.format(-Math.floor(gone / DAY), 'day')
  return onDay(time)
}

export const onDay = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const atTime = (time: number) => new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
/** A day of the server's own calendar, "2026-12-23". */
export const calendarDay = (day: string, weekday = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', day: 'numeric', month: 'short', ...(weekday ? { weekday: 'short' as const } : {}) })

/** The heading a moment stands under: Today, Yesterday, or the day. */
export function dayHeading(time: number, now = Date.now()): string {
  const start = (at: number) => new Date(at).setHours(0, 0, 0, 0)
  const days = Math.round((start(now) - start(time)) / DAY)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : onDay(time)
}

/** How a number moved, in percent, or null when there was nothing to compare it with. */
export const moved = ({ now, before }: Compared): number | null => (before === 0 ? null : Math.round(((now - before) / before) * 100))

export function size(bytes: number): string {
  const megabytes = bytes / 1_048_576
  return megabytes < 1024 ? `${count(Math.round(megabytes))} MB` : `${(megabytes / 1024).toFixed(1)} GB`
}

export function lasting(seconds: number): string {
  if (seconds < 3600) return counted(Math.max(1, Math.floor(seconds / 60)), 'minute')
  if (seconds < 86_400) return counted(Math.floor(seconds / 3600), 'hour')
  return counted(Math.floor(seconds / 86_400), 'day')
}

/** What to call someone: the name they chose, how they signed in, or the end of their id, which tells two of them apart. */
export const nameOf = (person: Pick<PersonRow, 'personId' | 'name' | 'account'>) => person.name ?? person.account?.name ?? person.account?.email ?? `Learner ${person.personId.slice(-4)}`

/** "took down", before the name of what it was done to. */
const DID: Record<string, (on: boolean | null) => [before: string, after?: string]> = {
  approve_course: () => ['approved'],
  take_down_course: () => ['took down'],
  put_back_course: () => ['put back'],
  ban_person: () => ['banned'],
  lift_ban: () => ['lifted the ban on'],
  disconnect_ai: () => ['disconnected the AI apps of'],
  finish_report: on => [on === false ? 'opened again' : 'finished'],
  set_official: on => (on ? ['gave', 'the official check'] : ['took the official check from']),
  set_admin: on => (on ? ['made', 'an admin'] : ['stopped', 'being an admin']),
  erase_person: () => ['deleted'],
}
export function didWhat({ action, on, target }: Pick<ActionRow, 'action' | 'on' | 'target'>) {
  const [before, after] = DID[action]?.(on) ?? [`did ${action.replace(/_/g, ' ')} to`]
  const name = target.kind === 'report' ? 'a problem report' : target.name ?? (action === 'erase_person' ? 'an account' : 'an account with no name')
  return { before, name, after }
}

/** What an AI is asking an admin to agree to: "Ban Sam for 30 days". */
export function asksTo({ action, input, targetName }: Pick<RequestRow, 'action' | 'input' | 'targetName'>): string {
  const who = targetName ?? 'an account with no name'
  const asks: Partial<Record<ChangeName, string>> = {
    ban_person: `Ban ${who} ${typeof input.days === 'number' ? `for ${counted(input.days, 'day')}` : 'with no end'}`,
    set_official: input.official ? `Give ${who} the official check` : `Take the official check from ${who}`,
    erase_person: `Delete ${who} and everything they made`,
    undo_action: 'Undo something in the record',
  }
  return asks[action] ?? `${action.replace(/_/g, ' ')}: ${who}`
}
