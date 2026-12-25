import { prefersReducedMotion } from '../../core/theme/reducedMotion'

/*
 * The one way anything in a tab bar moves. A shape is already where it belongs when its move starts, so a move only
 * plays it in from where it is seen at that moment. Moves are transforms the browser runs by itself: they stay smooth
 * while a page is being built, and when one is cut short the next starts from exactly what is on the screen.
 */

/** Marks our moves, so stopping one never touches a word's own colour change or press. */
const OURS = 'sx-tab'
const CLOCK = { id: OURS, duration: 280, easing: 'cubic-bezier(0.28, 0.84, 0.14, 1)' }
const FADE = { id: OURS, duration: 150, easing: 'ease-out' }

/**
 * A plate whose width changes by no more than this share moves whole, as one shape: its round ends change by at most
 * three pixels, which no one sees, and its parts can never show a seam between them on the way.
 */
const NEARLY = 0.15

/** Where a shape starts and ends across the screen. */
interface Span {
  left: number
  right: number
}

function canMove(el: Element): boolean {
  return typeof el.animate === 'function' && !prefersReducedMotion()
}

function ours(el: Element): Animation[] {
  return el.getAnimations?.({ subtree: true }).filter(move => move.id === OURS) ?? []
}

function stop(el: HTMLElement): void {
  for (const move of ours(el)) move.cancel()
  delete el.dataset.parts
}

let watching = false

/**
 * A window that changes width or a font that arrives moves where everything belongs, and a move already running would
 * land in the old place. So every move then ends at once, where everything belongs now. Height alone (a phone's
 * address bar) changes nothing in a row.
 */
function watchLayout(): void {
  if (watching || typeof window === 'undefined') return
  watching = true
  let width = window.innerWidth
  const settle = () => {
    for (const move of document.getAnimations?.() ?? []) if (move.id === OURS) move.finish()
  }
  window.addEventListener('resize', () => {
    if (window.innerWidth === width) return
    width = window.innerWidth
    settle()
  })
  document.fonts?.addEventListener?.('loadingdone', settle)
}

function play(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions): Animation {
  watchLayout()
  return el.animate(frames, options)
}

/** Where a plate is seen right now, even in the middle of a move. */
function seen(plate: HTMLElement): Span {
  const [, start, end] = plate.children
  return { left: start!.getBoundingClientRect().left, right: end!.getBoundingClientRect().right }
}

/**
 * Moves a plate from where it was seen to where it rests. A pill that keeps nearly its width (the phone's tabs are
 * equal shares) moves whole, as one shape. Otherwise the ends slide and only the middle, the same all the way along,
 * is scaled, so its round ends keep their shape.
 */
function glide(plate: HTMLElement, from: Span): void {
  stop(plate)
  const rest = plate.getBoundingClientRect()
  // No width means it is on a page that is not showing; it is right when it shows.
  if (!canMove(plate) || !rest.width || from.right <= from.left) return
  const share = (from.right - from.left) / rest.width
  if (Math.abs(share - 1) <= NEARLY) {
    play(plate, [{ transform: `translateX(${from.left - rest.left}px) scaleX(${share})` }, { transform: 'none' }], CLOCK)
    return
  }
  // Its width changes a lot, so it is drawn in parts until the move ends.
  plate.dataset.parts = ''
  const [middle, start, end] = plate.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
  const width = middle.getBoundingClientRect().width
  const [left, right] = [from.left - rest.left, from.right - rest.right]
  const whole = () => ours(plate).length || delete plate.dataset.parts
  play(start, [{ transform: `translateX(${left}px)` }, { transform: 'none' }], CLOCK).finished.then(whole, whole)
  play(end, [{ transform: `translateX(${right}px)` }, { transform: 'none' }], CLOCK)
  // A tab narrower than its two ends has no middle to scale.
  if (width > 0) play(middle, [{ transform: `translateX(${left}px) scaleX(${Math.max(0, (width + right - left) / width)})` }, { transform: 'none' }], CLOCK)
}

/**
 * Moves the raised pill from one tab to another. A pill still on its way starts from where it is seen. With no tab
 * after, it fades where it is.
 */
export function movePill(before: HTMLElement | undefined, after: HTMLElement | undefined): void {
  const coming = after && ours(after).length > 0
  const from = before ? seen(before) : coming ? seen(after) : undefined
  const opacity = coming ? Number(getComputedStyle(after).opacity) : before ? 1 : 0
  if (before) stop(before)
  if (after) {
    if (from) glide(after, from)
    else stop(after)
    if (opacity < 1 && canMove(after)) play(after, [{ opacity }, { opacity: 1 }], FADE)
    return
  }
  if (before && canMove(before)) play(before, [{ opacity: 1 }, { opacity: 0 }], FADE)
}
