// The finger on a phone's front sheet. It is taken only when it pulls down from the top of what scrolls, so reading and
// closing never fight; everything else stays the browser's.
import { dragTo, grab, release } from './pileMotion'

/** Closes past this part of its height, or at this speed in px a millisecond. */
const FAR = 0.25
const FAST = 0.4

interface Pull { finger: number; x: number; y: number; start: number; height: number; held: boolean; trail: { y: number; at: number }[] }

const NOT_A_HANDLE = 'input[type="range"], [data-own-drag], [contenteditable="true"]'

/** Everything that scrolls between what was touched and the sheet is at its top. */
function atTop(from: Element, sheet: Element): boolean {
  for (let el: Element | null = from; el && el !== sheet; el = el.parentElement) if (el.scrollTop > 0) return false
  return true
}

export function listenForDrags(host: HTMLElement): void {
  let pull: Pull | null = null

  const start = (finger: number, target: EventTarget | null, x: number, y: number, moving: boolean) => {
    const el = target instanceof Element ? target : null
    const sheet = el?.closest('.sx-sheet')
    if (pull || !el || !sheet || el.closest(NOT_A_HANDLE) || !atTop(el, sheet)) return
    pull = { finger, x, y, start: 0, height: 0, held: false, trail: [] }
    // Caught in the middle of a movement: it stops under the finger at once.
    if (moving) hold()
  }
  const hold = () => {
    const held = grab()
    if (!held || !pull) return void (pull = null)
    Object.assign(pull, { start: held.y, height: held.height, held: true })
  }
  /** Whether the movement is the sheet's. */
  const move = (x: number, y: number): boolean => {
    if (!pull) return false
    const down = y - pull.y
    if (!pull.held) {
      if (down <= 0 || Math.abs(x - pull.x) > down) {
        pull = null
        return false
      }
      hold()
      if (!pull) return false
    }
    pull.trail = [...pull.trail.slice(-5), { y, at: performance.now() }]
    const to = pull.start + down
    // Pulled up past its place it gives a little and no more.
    dragTo(to < 0 ? -4 * Math.log1p(-to / 8) : to)
    return true
  }
  const end = (cancelled = false) => {
    if (!pull) return
    const { held, height, start: from, y, trail } = pull
    pull = null
    if (!held) return
    const last = trail.at(-1)
    const first = trail.find(point => last && last.at - point.at < 90) ?? last
    const now = performance.now()
    // Held still before letting go: there is no speed left.
    const speed = last && first && last.at > first.at && now - last.at < 60 ? (last.y - first.y) / (last.at - first.at) : 0
    const moved = last ? from + last.y - y : from
    release(speed, !cancelled && speed > -0.1 && (speed > FAST || moved > height * FAR))
  }

  const moving = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest('.sx-sheet')?.getAnimations?.().length)
  host.addEventListener('touchstart', event => {
    const touch = event.changedTouches[0]!
    if (event.touches.length === 1) start(touch.identifier, event.target, touch.clientX, touch.clientY, moving(event.target))
  }, { passive: true })
  host.addEventListener('touchmove', event => {
    // A second finger changes nothing: the first one leads.
    const touch = [...event.changedTouches].find(item => item.identifier === pull?.finger)
    if (touch && move(touch.clientX, touch.clientY)) event.preventDefault()
    else if (pull?.held) event.preventDefault()
  }, { passive: false })
  const lifted = (event: TouchEvent) => {
    if ([...event.changedTouches].some(item => item.identifier === pull?.finger)) end(event.type === 'touchcancel')
  }
  host.addEventListener('touchend', lifted)
  host.addEventListener('touchcancel', lifted)

  // A mouse in a narrow window drags by the handle and the head.
  host.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !(event.target as Element).closest('.sx-sheet-handle, .sx-sheet-head') || (event.target as Element).closest('button, a')) return
    start(-1, event.target, event.clientX, event.clientY, moving(event.target))
    if (!pull) return
    const over = (next: PointerEvent) => void move(next.clientX, next.clientY)
    const up = () => {
      window.removeEventListener('pointermove', over)
      window.removeEventListener('pointerup', up)
      end()
    }
    window.addEventListener('pointermove', over)
    window.addEventListener('pointerup', up)
  })
}
