/*
 * The one way anything in a tab bar moves. A shape is already where it belongs when its move starts, so a move only
 * plays it in from where it was last seen. Moves are transforms the browser runs by itself: they stay smooth while
 * a page is being built, and when one is cut short the next starts from exactly what is on the screen.
 */

const CLOCK = { duration: 280, easing: 'cubic-bezier(0.28, 0.84, 0.14, 1)' }
const FADE = { duration: 150, easing: 'ease-out' }

/** Where a shape starts and ends across the screen. */
export interface Span {
  left: number
  right: number
}

function canMove(el: HTMLElement): boolean {
  if (typeof el.animate !== 'function') return false
  return typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function stop(el: HTMLElement): void {
  for (const move of el.getAnimations?.({ subtree: true }) ?? []) move.cancel()
}

/** Where a plate is seen right now, even in the middle of a move. */
function seen(plate: HTMLElement): Span {
  const [, start, end] = plate.children
  return { left: start!.getBoundingClientRect().left, right: end!.getBoundingClientRect().right }
}

/** Plays a plate in from where it was seen. */
export function glide(plate: HTMLElement, from: Span): void {
  stop(plate)
  const rest = plate.getBoundingClientRect()
  const [middle, start, end] = plate.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
  const width = middle.getBoundingClientRect().width
  // No width means it is on a page that is not showing.
  if (!canMove(plate) || !width || from.right <= from.left) return
  const left = from.left - rest.left
  const right = from.right - rest.right
  const scale = Math.max(0, (width + right - left) / width)
  start.animate([{ transform: `translateX(${left}px)` }, { transform: 'none' }], CLOCK)
  middle.animate([{ transform: `translateX(${left}px) scaleX(${scale})` }, { transform: 'none' }], CLOCK)
  end.animate([{ transform: `translateX(${right}px)` }, { transform: 'none' }], CLOCK)
}

/**
 * Moves the raised pill from one tab to another. With only one of them it fades in or out where it is, unless its tab
 * is sliding shut: then the bar is closing over it, and it is gone at once.
 */
export function movePill(before: HTMLElement | undefined, after: HTMLElement | undefined): void {
  const from = before && seen(before)
  if (before) stop(before)
  if (after) stop(after)
  if (after && from) glide(after, from)
  else if (after && canMove(after)) after.animate([{ opacity: 0 }, { opacity: 1 }], FADE)
  else if (before && canMove(before) && !before.parentElement?.hasAttribute('data-leaving')) before.animate([{ opacity: 1 }, { opacity: 0 }], FADE)
}

/**
 * Slides the window a tab is seen through, while its words stay where they are, so the words are covered and not
 * squashed. `from` and `to` are how much of the tab is shown, 0 to 1, and the words fade by as much. They are shares
 * and not pixels, so a tab that changes size on the way still ends fully open or shut.
 */
export function slideWindow(view: HTMLElement, from: number, to: 0 | 1): Animation | null {
  const words = view.firstElementChild as HTMLElement
  stop(view)
  if (!canMove(view) || !view.offsetWidth) return null
  const timing: KeyframeAnimationOptions = { ...CLOCK, fill: to ? 'none' : 'forwards' }
  words.animate([from, to].map(shown => ({ transform: `translateX(${100 - shown * 100}%)`, opacity: shown })), timing)
  return view.animate([from, to].map(shown => ({ transform: `translateX(${shown * 100 - 100}%)` })), timing)
}
