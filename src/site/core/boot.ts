/**
 * The start-up screen in index.html sits above the page while React builds it. Once the first
 * real frame has been drawn underneath, it fades away and is removed, so the change from the
 * shape of the page to the page itself is a soft cross-fade, never a jump. Called once, after
 * the first commit; calling it again does nothing. plan/blueprints/loading.md
 */
const FADE_MS = 220

export function leaveBoot(): void {
  if (typeof document === 'undefined') return
  const boot = document.getElementById('boot')
  if (!boot || boot.classList.contains('is-leaving')) return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    boot.remove()
    return
  }
  // Wait one frame so the page underneath has painted before the start-up screen starts to fade.
  requestAnimationFrame(() => {
    boot.classList.add('is-leaving')
    // The timer, not transitionend, removes it: a tab in the background never runs the transition.
    window.setTimeout(() => boot.remove(), FADE_MS + 40)
  })
}
