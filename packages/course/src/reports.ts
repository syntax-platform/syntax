// A problem a person reports: their words, and what Syntax itself wrote down in the minutes before. The website makes
// it, the server checks it again with the same rules, so nothing personal is ever kept: a value that could be somebody's
// name, words or address does not fit.
import { z } from 'zod'

const LEVELS = ['debug', 'info', 'warn', 'error'] as const
/** An id, a code, a path or a number written out. No spaces, no @. */
const PLAIN = /^[\w.:/+-]{1,120}$/
/** What a log line may call its data and still be left out, because one word of it is already personal. */
const PERSONAL = /name|email|title|query|words|label|text|uid|user|account|token|prompt|answer/i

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
  /** What the person wrote. They choose what goes in it. */
  note: z.string().max(1000),
  channel: plain,
  build: plain,
  route: plain,
  browser: z.string().max(300),
  screen: plain,
  lines: z.array(line).max(200),
})
export type Report = z.infer<typeof reportSchema>
export type ReportLine = Report['lines'][number]

/** A line of the website's log as it may leave the device: what happened and its ids, never the words. */
export function reportLine(entry: { time: string; level: ReportLine['level']; event: string; route: string; data?: Record<string, unknown> }): ReportLine {
  const data = Object.entries(entry.data ?? {}).filter((item): item is [string, string | number | boolean] => {
    const [key, value] = item
    return PLAIN.test(key) && !PERSONAL.test(key) && (typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && PLAIN.test(value)))
  })
  return {
    time: entry.time, level: entry.level, event: PLAIN.test(entry.event) ? entry.event : 'unnamed', route: PLAIN.test(entry.route) ? entry.route : '/',
    ...(data.length ? { data: Object.fromEntries(data) } : {}),
  }
}
