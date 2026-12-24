/** How far the page can be pulled past its end, and how firmly it goes back (per second). */
const MOST = 150
const PULL = 9
const SPRING = 12

/** Scrolling on past the end lifts the page off the place a little, and it springs back to where it rested. */
export function stretch(page: HTMLElement, way: HTMLElement) {
  let [at, speed, last] = [0, 0, 0]

  function step(now: number) {
    const s = Math.min(0.032, (now - last) / 1000)
    last = now
    speed += (-SPRING * SPRING * at - 2 * SPRING * speed) * s
    at = Math.min(MOST, Math.max(0, at + speed * s))
    const done = at < 0.3 && Math.abs(speed) < 8
    if (done) at = speed = 0
    page.style.translate = done ? '' : `0 ${-at}px`
    way.style.transform = done ? '' : `translateY(${-at * 0.4}px)`
    if (!done) requestAnimationFrame(step)
  }

  window.addEventListener('wheel', event => {
    if (event.deltaY <= 0 || event.ctrlKey || innerHeight + scrollY < document.documentElement.scrollHeight - 1) return
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 18 : 1
    if (!at && !speed) {
      last = performance.now()
      requestAnimationFrame(step)
    }
    // The further it is pulled, the harder it pulls back.
    speed += Math.min(120, event.deltaY * lines) * PULL * (1 - at / MOST) ** 2
  }, { passive: true })
}
