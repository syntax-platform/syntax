import { isReport, type Report } from '@syntax-platform/course/reports'

export const endpoint = (import.meta.env.VITE_SYNTAX_SERVER_URL || '').replace(/\/+$/, '') + '/api/reports'
const prefix = 'syntax.problem.v1.'
const ttl = 86400_000
const send = window.fetch.bind(window)
const pending = new Map<string, string>()
let busy = false

function notice(message: string) {
  const item = document.createElement('output')
  item.textContent = message
  item.style.cssText = 'position:fixed;bottom:24px;left:5%;background:#222;color:white;padding:12px;z-index:2147483647'
  document.body.append(item)
  setTimeout(() => item.remove(), 5000)
}

function forget(id: string) {
  pending.delete(id)
  try { localStorage.removeItem(prefix + id) } catch { /* Storage disabled. */ }
}

async function flush() {
  if (busy) return
  busy = true
  let manual = false
  try {
    for (const [id, body] of pending) {
      const report: Report = JSON.parse(body)
      manual = report.kind === 'manual'
      if (report.lines.at(-1)!.at + ttl < Date.now()) {
        forget(id)
        continue
      }
      const result = await send(endpoint, {
        method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer',
        redirect: 'error', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      })
      if (!result.ok || (await result.json()).id !== id) throw Error()
      forget(id)
      if (report.kind === 'manual') notice('Report sent.')
    }
  } catch {
    // Only a report the person sent themselves is worth interrupting them for.
    if (manual) notice('Report waiting on this device. We will try again.')
  } finally {
    busy = false
  }
}

export function queue(report: Report) {
  let body = JSON.stringify(report)
  while (body.length > 250000 && report.frames.length > 2) {
    report.frames = report.frames.filter((_, i, frames) => i % 2 === 0 || i === frames.length - 1)
    body = JSON.stringify(report)
  }
  if (pending.size >= 8) forget(pending.keys().next().value!)
  pending.set(report.id, body)
  try { localStorage.setItem(prefix + report.id, body) } catch {
    if (report.kind === 'manual') notice('Keep this tab open while we try to send your report.')
  }
  void flush()
}

export function resume() {
  try {
    for (const key of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((key): key is string => key !== null && key.startsWith(prefix))) {
      const body = localStorage.getItem(key)!
      try {
        const report = JSON.parse(body)
        if (isReport(report) && key === prefix + report.id && body.length <= 250000) pending.set(report.id, JSON.stringify(report))
        else localStorage.removeItem(key)
      } catch { localStorage.removeItem(key) }
    }
  } catch { /* Storage disabled. */ }
  addEventListener('online', flush)
  setInterval(flush, 60_000)
  void flush()
}
