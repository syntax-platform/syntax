import { getLogSessionId, setLogSender } from '../../log'
import type { Line, Report } from './reportFormat'
import { context, maskNote } from './context'
import { events } from './reportVocabulary'
import { geometry, identify } from './geometry'
import { queue, resume } from './transport'

/** A report id. `crypto.randomUUID` exists only on https pages and localhost, so plain http previews get a random id of their own. */
function reportId(): string {
  const make = globalThis.crypto?.randomUUID
  if (typeof make === 'function') return make.call(globalThis.crypto)
  return `report-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function record() {
  const lines: Line[] = []
  const frames: Report['frames'] = []
  const session = getLogSessionId()
  const recently = new Map<string, number>()
  let scheduled = false
  let lastSend = 0
  let activeUntil = 0
  function save(kind: Line['kind'], note = '') {
    const since = Date.now() - 60_000
    queue({ id: reportId(), kind, note,
      lines: lines.filter(line => line.at >= since), frames: frames.filter(frame => frame.at >= since) })
    lastSend = Date.now()
  }
  function log(kind: Line['kind'], target?: string, other?: string, value?: number, event?: Line['event']) {
    lines.push({ ...context(session), kind, target, other, value, event })
    if (lines.length > 180) lines.shift()
  }
  function issue(kind: Line['kind'], target?: string, other?: string, value?: number) {
    const key = [kind, target, other].join()
    const now = Date.now()
    if (now - (recently.get(key) ?? 0) < 5000) return
    recently.set(key, now)
    if (recently.size > 500) recently.delete(recently.keys().next().value!)
    log(kind, target, other, value)
    if (scheduled) return
    scheduled = true
    setTimeout(() => {
      scheduled = false
      save(kind)
    }, Math.max(800, lastSend + 8000 - now))
  }
  const sample = geometry(issue)
  function capture() {
    if (document.hidden) return
    const at = Date.now()
    const boxes = sample()
    frames.push({ at, width: innerWidth, height: innerHeight, boxes })
    while (frames.length > 240 || frames[0]?.at < at - 60_000) frames.shift()
  }
  function changed() { activeUntil = performance.now() + 900 }
  let idle = false
  let previous = 0
  setInterval(() => {
    if (idle || (performance.now() > activeUntil && Date.now() - previous < 1500)) return
    idle = true
    const run = () => {
      idle = false
      previous = Date.now()
      capture()
    }
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 300 })
    else setTimeout(run, 0)
  }, 250)
  new MutationObserver(changed).observe(document.body, { childList: true, subtree: true, characterData: true })
  for (const type of ['animationstart','transitionrun','resize','scroll']) addEventListener(type, changed, true)
  addEventListener('click', event => {
    if (event.target instanceof Element) log('click', identify(event.target.closest('button,a') || event.target))
    changed()
  }, true)
  let lastScroll = 0
  addEventListener('scroll', event => {
    if (Date.now() - lastScroll < 250) return
    lastScroll = Date.now()
    const node = event.target instanceof Element ? event.target : document.documentElement
    log('scroll', identify(node), undefined, Math.round(node.scrollTop))
  }, true)
  function page() { log('page'); changed() }
  page()
  // The router fires `pushState` on the window for each move (wouter); Back and Forward fire `popstate`.
  for (const type of ['pushState', 'popstate']) addEventListener(type, page)
  let last = 0
  document.addEventListener('visibilitychange', () => { last = 0; log('tab', undefined, undefined, Number(document.hidden)) })
  function tick(now: number) {
    if (!document.hidden && last && now - last > 65) {
      issue('slow-frame', undefined, undefined, Math.round(now - last))
      if (document.getAnimations().some(a => a.playState === 'running')) issue('animation-skip', undefined, undefined, Math.round(now - last))
    }
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  for (const type of ['layout-shift','long-animation-frame','event']) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (type === 'layout-shift') {
          const shift = entry as PerformanceEntry & { sources?: { node?: Node }[] }
          for (const source of shift.sources ?? []) if (source.node instanceof Element) issue('layout-jump', identify(source.node))
        } else if (entry.duration >= (type === 'event' ? 200 : 65)) {
          issue(type === 'event' ? 'slow-input' : 'slow-frame', undefined, undefined, Math.round(entry.duration))
        }
      }
    }).observe({ type })
  }
  setLogSender(entry => {
    if (entry.event === 'app.unhandled_error') issue('react-error')
    else if (entry.level === 'error') issue('error')
    else log(entry.level, undefined, undefined, undefined, events.find(event => event === entry.event))
  })
  const original = console.error
  console.error = (...args) => { issue('console-error'); original.apply(console, args) }
  addEventListener('error', event => issue(event instanceof ErrorEvent ? 'window-error' : 'request-failed'), true)
  addEventListener('unhandledrejection', () => issue('rejection'))
  const xhrSend = XMLHttpRequest.prototype.send
  XMLHttpRequest.prototype.send = function (body) {
    this.addEventListener('loadend', () => {
      if (this.status === 0 || this.status >= 400) issue('request-failed', undefined, undefined, this.status)
    }, { once: true })
    return xhrSend.call(this, body)
  }
  const fetch = window.fetch
  window.fetch = async (...args) => {
    try {
      const response = await fetch(...args)
      if (response.status >= 400) issue('request-failed', undefined, undefined, response.status)
      return response
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) issue('request-failed')
      throw error
    }
  }
  addEventListener('syntax-report', () => {
    const input = prompt('Report a Problem\nWhat happened? Personal details and unknown words will be hidden.')
    if (input === null) return
    const note = input.trim() ? maskNote(input.slice(0,160)) : ''
    if (!confirm('Send this report with the last minute of activity?\n' + note)) return
    log('manual')
    save('manual', note)
  })
  resume()
}
