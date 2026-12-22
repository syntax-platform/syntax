// Report a Problem: what the person writes, with the last things Syntax wrote down. The menu and the error screen ask
// for it by an event, and it draws itself outside the site, so it still opens when a page has broken.
import { reportLine, type Report } from '@syntax-platform/course/reports'
import { getChannel } from './channel'
import { getRecentLogEntries, logInfo, logWarn } from './log'
import { serverUrl } from './server'

const LINES = 150
/** Beta's reports go to Beta's own server, which has what Beta has. */
const BETA_SERVER = 'https://api-beta.syntax1.one'

export function makeReport(note: string): Report {
  const plain = (value: string) => value.replace(/[^\w.:/+-]/g, '').slice(0, 120) || 'unknown'
  const env = import.meta.env
  return {
    id: crypto.randomUUID?.() ?? '00000000-0000-4000-8000-000000000000'.replace(/0/g, () => Math.floor(Math.random() * 16).toString(16)),
    time: new Date().toISOString(), note: note.trim().slice(0, 1000),
    channel: getChannel(), build: plain(env.VITE_SYNTAX_COMMIT || env.VITE_SYNTAX_BUILD || env.MODE), route: plain(location.pathname),
    browser: navigator.userAgent.slice(0, 300), screen: `${innerWidth}x${innerHeight}`,
    lines: getRecentLogEntries(LINES).map(reportLine),
  }
}

/** What the report says beside the person's words, for them to read before they send it. */
export const reportWords = (report: Report) => [
  `${report.channel} ${report.build}, ${report.route}, ${report.screen}`, report.browser,
  ...report.lines.map(line => `${line.time.slice(11, 19)} ${line.level} ${line.event} ${line.route}${line.data ? ` ${JSON.stringify(line.data)}` : ''}`),
].join('\n')

export async function sendReport(report: Report): Promise<boolean> {
  const server = getChannel() === 'beta' ? BETA_SERVER : serverUrl()
  if (!server) return false
  try {
    const answer = await fetch(`${server}/api/reports`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report), credentials: 'omit', signal: AbortSignal.timeout(10_000),
    })
    if (!answer.ok) throw new Error(String(answer.status))
    logInfo('report', 'report.sent', 'A problem report was sent.', { reportId: report.id })
    return true
  } catch (error) {
    logWarn('report', 'report.not_sent', 'A problem report could not be sent.', { reason: error instanceof Error ? error.message : 'unknown' })
    return false
  }
}

export function listenForReports(): void {
  let open = false
  window.addEventListener('syntax-report', () => {
    if (open) return
    open = true
    void import('./logReportSheet').then(({ showReportSheet }) => showReportSheet(() => { open = false }), error => {
      open = false
      logWarn('report', 'report.not_opened', 'Report a Problem did not open. Reload the page, then try again.', { reason: String(error) })
    })
  })
}
