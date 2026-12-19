/**
 * How a page arrives after a wait. While `data-arriving` is on the page, a page's parts rise
 * into place one after another and the phone's tab bar slides up (loading.css), so the page
 * settles in instead of snapping. index.html turns it on for the first page; a page that
 * loaded its own file turns it on as it replaces its outline. plan/blueprints/loading.md
 */
const SETTLED_AFTER_MS = 900

let timer: number | undefined

/** Lets the parts drawn now arrive, then stops, so nothing drawn later animates. */
export function arrive(): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.arriving = ''
  settle()
}

/** Ends the arrival a moment from now (the first page's arrival was started by index.html). */
export function settle(): void {
  if (typeof window === 'undefined') return
  window.clearTimeout(timer)
  timer = window.setTimeout(() => delete document.documentElement.dataset.arriving, SETTLED_AFTER_MS)
}
