// A problem a person reports: what Syntax itself wrote down in the minutes before, and later their own words. The
// website makes it, the server checks it again with the same rules, so nothing personal is ever kept: a value that could
// be somebody's name or address does not fit, and a word the list below does not hold becomes a star.
import { z } from 'zod'

const LEVELS = ['debug', 'info', 'warn', 'error'] as const
/** An id, a code, a path or a number written out. No spaces, no @. */
const PLAIN = /^[\w.:/+-]{1,120}$/
/** What a log line may call its data and still be left out, because one word of it is already personal. */
const PERSONAL = /name|email|title|query|words|label|text|uid|user|account|token|prompt|answer/i

const WORDS = new Set('a after again animation at back bar bottom button buttons can cannot change click close content course cuts did down error flickers freezes from get go hidden home in is it jumps keeps left lesson library load loading menu missing move moves next off on open overlaps page phone profile right screen scroll see settings skips slow stuck switch tab tabs text the to top when window work wrong'.split(' '))
/** The most a person can write about a problem. */
export const NOTE_LIMIT = 1000

/** What a person wrote, as it may leave the device: plain words about a screen stay, every other word becomes a star. */
export function maskNote(text: string): string {
  return text.trim().toLowerCase().split(/\s+/).filter(Boolean)
    .map(word => word.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')).map(word => (WORDS.has(word) ? word : '*')).join(' ').slice(0, NOTE_LIMIT)
}

const plain = z.string().regex(PLAIN)
const line = z.strictObject({
  time: z.iso.datetime(),
  level: z.enum(LEVELS),
  event: plain,
  route: plain,
  data: z.record(plain.refine(key => !PERSONAL.test(key)), z.union([plain, z.number(), z.boolean()])).optional(),
})
export const reportSchema = z.strictObject({
  id: z.uuid(),
  time: z.iso.datetime(),
  /** The person's own words, masked. Empty in a report sent with one press. */
  note: z.string().max(NOTE_LIMIT).refine(note => note === maskNote(note)),
  /** The report these words were written for. A sent report never changes, so words added to it come as one more. */
  about: z.uuid().optional(),
  channel: plain,
  build: plain,
  route: plain,
  browser: z.string().max(300),
  screen: plain,
  lines: z.array(line).max(200),
})
export type Report = z.infer<typeof reportSchema>
export type ReportLine = Report['lines'][number]

/** Where in Syntax's own code an error came from, and its kind. Its message stays behind: it can hold anything. */
function place(stack: unknown): Record<string, string> {
  if (typeof stack !== 'string') return {}
  const [, kind] = /^(\w*Error)\b/.exec(stack) ?? []
  const [, file, spot] = /([\w.-]+\.[cm]?[jt]sx?)(?:\?[^:\s)]*)?(:\d+:\d+)/.exec(stack) ?? []
  return { ...(kind ? { kind } : {}), ...(file ? { at: file + spot } : {}) }
}

/** A line of the website's log as it may leave the device: what happened and its ids, never the words. */
export function reportLine(entry: { time: string; level: ReportLine['level']; event: string; route: string; data?: Record<string, unknown> }): ReportLine {
  const data = Object.entries({ ...entry.data, ...place(entry.data?.stack) }).filter((item): item is [string, string | number | boolean] => {
    const [key, value] = item
    return PLAIN.test(key) && !PERSONAL.test(key) && (typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && PLAIN.test(value)))
  })
  return {
    time: entry.time, level: entry.level, event: PLAIN.test(entry.event) ? entry.event : 'unnamed', route: PLAIN.test(entry.route) ? entry.route : '/',
    ...(data.length ? { data: Object.fromEntries(data) } : {}),
  }
}
