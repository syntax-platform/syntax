// Problem reports: made from the recent log, kept on this device until a server has them, and sent again by themselves.
import { maskNote, reportLine, type Report } from '@syntax-platform/course/reports'
import { getChannel } from './channel'
import { getLogEntries, logInfo, logWarn, type LogEntry } from './log'
import { WAITING_REPORTS } from './logReport'
import { serverUrl } from './server'

const MINUTE = 60_000
const LINES = 150
const KEPT = 20
const DRAFT = 'syntax.report.words.v1'
/** Words left behind longer than this are about something else. */
const DRAFT_MS = 60 * MINUTE
/** Beta's reports go to Beta's own server, which has what Beta has. */
const BETA_SERVER = 'https://api-beta.syntax1.one'

const ago = (entry: LogEntry) => Date.now() - Date.parse(entry.time)

/** The newest thing that went wrong in the last ten minutes: a real error before a refusal or a failed try. */
export function newestProblem(): LogEntry | null {
  const recent = [...getLogEntries()].reverse().filter(entry => entry.area !== 'report' && entry.area !== 'notice' && ago(entry) < 10 * MINUTE)
  return recent.find(entry => entry.level === 'error')
    ?? recent.find(entry => entry.level === 'warn' && /fail|refused|no_answer|missing|invalid/.test(entry.event)) ?? null
}

/** What led up to the problem, from a minute before it. With no problem, the last minute. */
export function makeReport(problem: LogEntry | null): Report {
  const from = (problem ? Date.parse(problem.time) : Date.now()) - MINUTE
  const plain = (value: string) => value.replace(/[^\w.:/+-]/g, '').slice(0, 120) || 'unknown'
  const env = import.meta.env
  return {
    id: crypto.randomUUID?.() ?? '00000000-0000-4000-8000-000000000000'.replace(/0/g, () => Math.floor(Math.random() * 16).toString(16)),
    time: new Date().toISOString(), note: '',
    channel: getChannel(), build: plain(env.VITE_SYNTAX_COMMIT || env.VITE_SYNTAX_BUILD || env.MODE), route: plain(location.pathname),
    browser: navigator.userAgent.slice(0, 300), screen: `${innerWidth}x${innerHeight}`,
    lines: getLogEntries().filter(entry => Date.parse(entry.time) >= from).slice(-LINES).map(reportLine),
  }
}

/** A person's words for a report already sent. */
export const makeWords = (about: string, words: string): Report => ({ ...makeReport(null), lines: [], about, note: maskNote(words) })

/** All of a report, for a person to read. */
export const reportWords = (report: Report) => [
  `${report.channel} ${report.build}, ${report.route}, ${report.screen}`, report.browser,
  ...report.lines.map(line => `${line.time.slice(11, 19)} ${line.level} ${line.event} ${line.route}${line.data ? ` ${JSON.stringify(line.data)}` : ''}`),
].join('\n')

/** Stands in for the browser's storage when it is full or shut, so a report lasts at least as long as the page. */
let held: Report[] = []

export function waitingReports(): Report[] {
  let saved: Report[] = []
  try {
    const read: unknown = JSON.parse(localStorage.getItem(WAITING_REPORTS) ?? '[]')
    if (Array.isArray(read)) saved = read.filter((item): item is Report => typeof item?.id === 'string')
  } catch { /* Unreadable or shut: only what this page holds. */ }
  return [...saved, ...held.filter(item => !saved.some(other => other.id === item.id))]
}

function keep(reports: Report[]): void {
  const kept = reports.slice(-KEPT)
  try {
    if (kept.length) localStorage.setItem(WAITING_REPORTS, JSON.stringify(kept))
    else localStorage.removeItem(WAITING_REPORTS)
    held = []
  } catch {
    held = kept
  }
}

async function post(server: string, report: Report): Promise<number> {
  try {
    const answer = await fetch(`${server}/api/reports`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report), credentials: 'omit', signal: AbortSignal.timeout(10_000),
    })
    return answer.status
  } catch {
    return 0
  }
}

let again: number | undefined
async function sendAll(): Promise<void> {
  const server = getChannel() === 'beta' ? BETA_SERVER : serverUrl()
  for (const report of server ? waitingReports() : []) {
    const status = await post(server!, report)
    if (status === 201) {
      keep(waitingReports().filter(item => item.id !== report.id))
      logInfo('report', 'report.sent', 'A problem report was sent.', { reportId: report.id })
      continue
    }
    logWarn('report', 'report.not_sent', 'A problem report could not be sent yet. It is kept on this device.', { reportId: report.id, status })
    // One report the server cannot read must not hold back the others.
    if (status !== 400 && status !== 413) break
  }
  window.clearTimeout(again)
  if (waitingReports().length) again = window.setTimeout(() => void sendWaiting(), MINUTE)
}

let sending = Promise.resolve()
/** One round at a time, so a report is never sent twice at once. */
export const sendWaiting = (): Promise<void> => (sending = sending.then(sendAll))

/** True once a server has it. Until then it is kept here and goes by itself. */
export async function sendReport(report: Report): Promise<boolean> {
  keep([...waitingReports(), report])
  await sendWaiting()
  return !waitingReports().some(item => item.id === report.id)
}

export interface Draft { about: string; words: string; at: number }

/** Words begun and not added, unless something newer has gone wrong since. */
export function readDraft(): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null
    if (typeof draft?.about !== 'string' || typeof draft.words !== 'string' || !(Date.now() - draft.at < DRAFT_MS)) return null
    const problem = newestProblem()
    return problem && Date.parse(problem.time) > draft.at ? null : draft
  } catch {
    return null
  }
}

export function keepDraft(about: string, words: string): void {
  try {
    if (words.trim()) localStorage.setItem(DRAFT, JSON.stringify({ about, words, at: Date.now() } satisfies Draft))
    else localStorage.removeItem(DRAFT)
  } catch { /* The box on screen still holds them. */ }
}
