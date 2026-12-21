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

/** Both round ends of a plate (tabs.css): the least a pill can shrink to. */
const ENDS = 44

/** Where a shape starts and ends across the screen. */
export interface Span {
  left: number
  right: number
}

/** How much of a passing tab is seen, 0 to 1, and how strongly its words show. */
export interface Opening {
  shown: number
  opacity: number
}

function canMove(el: Element): boolean {
  if (typeof el.animate !== 'function') return false
  return typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
 * Moves a plate from one span to another: from where it was seen to where it rests, or, given `to`, away from where it
 * rests. A pill that keeps nearly its width (the phone's tabs are equal shares) moves whole, as one shape. Otherwise
 * the ends slide and only the middle, the same all the way along, is scaled, so its round ends keep their shape. The
 * bar's outline always moves in parts: its end keeps step, to the pixel, with a lesson tab sliding open or shut.
 */
export function glide(plate: HTMLElement, from: Span, to?: Span, mayMoveWhole = false): void {
  stop(plate)
  const rest = plate.getBoundingClientRect()
  // No width means it is on a page that is not showing; it is right when it shows.
  if (!canMove(plate) || !rest.width || from.right <= from.left) return
  const options = { ...CLOCK, fill: to ? 'forwards' : 'none' } as const
  const share = (span: Span) => (span.right - span.left) / rest.width
  const all = (span?: Span) => (span ? `translateX(${span.left - rest.left}px) scaleX(${share(span)})` : 'none')
  const nearly = (span?: Span) => !span || Math.abs(share(span) - 1) <= NEARLY
  if (mayMoveWhole && nearly(from) && nearly(to)) {
    play(plate, [{ transform: all(from) }, { transform: all(to) }], options)
    return
  }
  // Its width changes a lot, so it is drawn in parts until the move ends.
  plate.dataset.parts = ''
  const [middle, start, end] = plate.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
  const width = middle.getBoundingClientRect().width
  /** The three parts with the left edge and the right edge this far from where they rest. */
  const at = (span?: Span) => {
    if (!span) return { start: 'none', middle: 'none', end: 'none' }
    const [left, right] = [span.left - rest.left, span.right - rest.right]
    return {
      start: `translateX(${left}px)`,
      middle: `translateX(${left}px) scaleX(${Math.max(0, (width + right - left) / width)})`,
      end: `translateX(${right}px)`,
    }
  }
  const [a, b] = [at(from), at(to)]
  const whole = () => ours(plate).length || delete plate.dataset.parts
  play(start, [{ transform: a.start }, { transform: b.start }], options).finished.then(whole, whole)
  play(end, [{ transform: a.end }, { transform: b.end }], options)
  // A tab narrower than its two ends has no middle to scale.
  if (width > 0) play(middle, [{ transform: a.middle }, { transform: b.middle }], options)
}

/**
 * Moves the raised pill from one tab to another. A pill still on its way starts from where it is seen. With no tab
 * after, it fades where it is, or, if its tab is sliding shut, its right end goes with the closing tab's and it fades,
 * so it never stands past the bar's end.
 */
export function movePill(before: HTMLElement | undefined, after: HTMLElement | undefined): void {
  const coming = after && ours(after).length > 0
  const from = before ? seen(before) : coming ? seen(after) : undefined
  const opacity = coming ? Number(getComputedStyle(after).opacity) : before ? 1 : 0
  if (before) stop(before)
  if (after) {
    if (from) glide(after, from, undefined, true)
    else stop(after)
    if (opacity < 1 && canMove(after)) play(after, [{ opacity }, { opacity: 1 }], FADE)
    return
  }
  if (!before || !canMove(before)) return
  if (before.parentElement?.hasAttribute('data-leaving')) {
    glide(before, from!, { left: from!.left - ENDS, right: from!.left })
    play(before, [{ opacity: 1 }, { opacity: 0 }], CLOCK)
  } else {
    play(before, [{ opacity: 1 }, { opacity: 0 }], FADE)
  }
}

/** How much of a passing tab's window is seen. The window is the tab's child, and the tab itself never moves. */
export function seenWindow(view: HTMLElement): Opening {
  const tab = view.parentElement!.getBoundingClientRect()
  const width = view.offsetWidth
  const shown = width ? (view.getBoundingClientRect().right - tab.left) / width : 0
  const words = view.firstElementChild
  return { shown: Math.min(1, Math.max(0, shown)), opacity: words ? Number(getComputedStyle(words).opacity) : 1 }
}

/**
 * Slides the window a tab is seen through, while its words stay where they are, so the words are covered and not
 * squashed. The shares are of the tab's own width, so a tab that changes size on the way still ends where it should.
 * A window left anything but fully open stays as it ends, until its tab is taken away.
 */
export function slideWindow(view: HTMLElement, from: Opening, to: Opening): Animation | null {
  const words = view.firstElementChild!
  stop(view)
  if (!canMove(view) || !view.offsetWidth) return null
  const options = { ...CLOCK, fill: to.shown < 1 || to.opacity < 1 ? 'forwards' : 'none' } as const
  play(words, [from, to].map(at => ({ transform: `translateX(${100 - at.shown * 100}%)`, opacity: at.opacity })), options)
  return play(view, [from, to].map(at => ({ transform: `translateX(${at.shown * 100 - 100}%)` })), options)
}
