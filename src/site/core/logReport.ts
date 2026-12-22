// The one way in to Report a Problem. The menu, an error page and a failed action all ask for it with this event, and
// it draws itself outside the site, so it still opens when a page has broken.
import { logWarn } from './log'
import { notify } from '../notice/notify'

export const WAITING_REPORTS = 'syntax.report.waiting.v1'

export function openReport(): void {
  window.dispatchEvent(new Event('syntax-report'))
}

/** Reports that could not go last time go now. Their code is only loaded when there is one. */
function sendKept(): void {
  try {
    if (!localStorage.getItem(WAITING_REPORTS)) return
  } catch {
    return
  }
  void import('./logReportSend').then(({ sendWaiting }) => sendWaiting(), () => {})
}

export function listenForReports(): void {
  let open = false
  window.addEventListener('syntax-report', () => {
    if (open) return
    open = true
    void import('./logReportSheet').then(({ showReportSheet }) => showReportSheet(() => { open = false }), error => {
      open = false
      logWarn('report', 'report.not_opened', 'Report a Problem did not open.', { reason: String(error) })
      notify('Report a Problem did not open. Check your connection, then try again', { tone: 'error', source: 'report' })
    })
  })
  window.addEventListener('online', sendKept)
  sendKept()
}
