// How the Library moves when what stands in it changes: everything is put in its new place at once, and then drawn on its
// way there from where it was seen last. So a press halfway goes on from there, and only what is in sight moves.
// That, and a new row starting under the one before it, is converted from osu! (ppy/osu, MIT,
// osu.Game/Graphics/Carousel/Carousel.cs, `Update` and `updateDisplayedRange`); see THIRD-PARTY-NOTICES.md.
import { prefersReducedMotion } from '../core/theme/reducedMotion'

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const OPEN_MS = 520
const SHUT_MS = 380
/** Between one row and the next as they come out, and how many wait their turn. */
const AFTER_MS = 14
const WAITING = 8
/** How much of the room under the subjects an opened list may ask for before the page stops making way. */
const ROOM = 0.62

interface Seen { top: number; left: number }
const running = new Set<Animation>()
let page: { el: HTMLElement; animation: Animation } | null = null

const shiftOf = (el: HTMLElement) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
const pieces = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-piece]')]
const seenOf = (el: HTMLElement): Seen => {
  const { top, left } = el.getBoundingClientRect()
  return { top, left }
}

/** What the list scrolls in: its own side of the window on a computer, and the whole page in a hand. */
export function scrollerOf(root: HTMLElement): HTMLElement {
  const own = root.closest<HTMLElement>('.sx-library-side')
  return own && getComputedStyle(own).overflowY === 'auto' ? own : (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

/** The part of the window the list is seen in, between the subjects and the row of places. */
function sightOf(root: HTMLElement) {
  const top = root.closest('.sx-library-side')?.querySelector('.sx-library-top')?.getBoundingClientRect().bottom ?? 0
  const row = parseFloat(getComputedStyle(root).getPropertyValue('scroll-margin-bottom')) || 0
  return { top, bottom: window.innerHeight - row }
}

function run(el: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions): Animation {
  const animation = el.animate(frames, { easing: EASE, fill: 'backwards', ...timing })
  running.add(animation)
  animation.onfinish = animation.oncancel = () => running.delete(animation)
  return animation
}

/** Somebody scrolls: the page is theirs at once, where it is seen now. */
function letGo(): void {
  if (!page) return
  const { el, animation } = page
  const scroller = scrollerOf(el)
  const shift = shiftOf(el)
  const before = scroller.scrollTop
  page = null
  animation.cancel()
  scroller.scrollTop = before - shift
  // The page may have become too short to stand there. What is left of the way is still gone slowly.
  const left = shift + scroller.scrollTop - before
  if (Math.abs(left) > 1) movePage(el, left, SHUT_MS)
}

function movePage(el: HTMLElement, by: number, duration: number): void {
  const animation = run(el, [{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration })
  page = { el, animation }
  animation.addEventListener('finish', () => { if (page?.animation === animation) page = null })
}

if (typeof window !== 'undefined') for (const type of ['wheel', 'touchstart'] as const) window.addEventListener(type, letGo, { passive: true, capture: true })

export interface Turned {
  /** The heading that was pressed. It is what stays under the eye. */
  heading: HTMLElement
  opens: boolean
  /** Where the page was before this was opened, to go back to. */
  backTo?: number
}

/** Changes what stands in `root` and moves it there. `turned` is a drop-down that opens or shuts; without one, what stays glides and what is new fades in. */
export function glide(root: HTMLElement, change: () => void, turned?: Turned): Promise<unknown> {
  const reduced = prefersReducedMotion() || typeof root.animate !== 'function'
  const scroller = scrollerOf(root)
  const before = new Map(pieces(root).map(el => [el, seenOf(el)]))
  for (const animation of [...running]) animation.cancel()
  page = null
  change()

  const sight = sightOf(root)
  if (turned) {
    const box = turned.heading.getBoundingClientRect()
    if (turned.opens) {
      const rows = turned.heading.nextElementSibling?.getBoundingClientRect().height ?? 0
      const wanted = Math.min(rows, (sight.bottom - sight.top) * ROOM)
      const short = box.bottom + wanted - sight.bottom
      if (short > 0) scroller.scrollTop += Math.min(short, box.top - sight.top)
    } else if (turned.backTo !== undefined) {
      // Back to where it was, but never so far that the heading that was pressed is out of sight.
      const at = scroller.scrollTop
      const most = at + box.top - sight.top, least = at + box.bottom - sight.bottom
      scroller.scrollTop = Math.max(least, Math.min(most, turned.backTo))
    }
  }

  const fades: Animation[] = []
  const now = pieces(root)
  if (reduced) {
    if (typeof root.animate !== 'function') return Promise.resolve()
    for (const el of now) if (!before.has(el)) fades.push(run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }))
    return Promise.allSettled(fades.map(animation => animation.finished))
  }

  const duration = turned && !turned.opens ? SHUT_MS : OPEN_MS
  const after = new Map(now.map(el => [el, seenOf(el)]))
  const anchor = turned?.heading
  const by = anchor ? before.get(anchor)!.top - after.get(anchor)!.top : 0
  if (Math.abs(by) > 0.5) movePage(root, by, duration)

  const floor = anchor ? anchor.getBoundingClientRect().bottom - by : 0
  const inSight = (top: number) => top < sight.bottom + 80 && top > sight.top - 200
  let nth = 0
  for (const el of now) {
    const to = after.get(el)!
    const from = before.get(el)
    const shuts = el.closest('[data-shuts]') !== null
    const shown = to.top + by
    if (!from) {
      if (!inSight(to.top)) continue
      if (!anchor) fades.push(run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 60, easing: 'ease-out' }))
      else fades.push(run(el, [{ transform: `translateY(${floor - el.offsetHeight - to.top}px)` }, { transform: 'none' }], { duration, delay: Math.min(nth++, WAITING) * AFTER_MS }))
    } else if (shuts) {
      // Out of sight already: it only waits for the others.
      if (!inSight(from.top)) continue
      fades.push(run(el, [{ transform: `translateY(${from.top - shown}px)` }, { transform: `translateY(${floor - el.offsetHeight - to.top}px)` }], { duration, fill: 'both' }))
    } else {
      const down = from.top - shown, across = from.left - to.left
      if (Math.abs(down) < 0.5 && Math.abs(across) < 0.5) continue
      if (!inSight(from.top) && !inSight(to.top)) continue
      fades.push(run(el, [{ transform: `translate(${across}px, ${down}px)` }, { transform: 'none' }], { duration }))
    }
  }
  return Promise.allSettled([...fades, ...(page ? [(page as { animation: Animation }).animation] : [])].map(animation => animation.finished))
}

/** A copy of what is seen, over the page and on its own, so it can leave while what it was part of has gone. */
function copyOf(el: HTMLElement, within: HTMLElement): HTMLElement {
  const copy = el.cloneNode(true) as HTMLElement
  const drawn = el.querySelectorAll('canvas')
  copy.querySelectorAll('canvas').forEach((canvas, at) => canvas.getContext('2d')?.drawImage(drawn[at]!, 0, 0))
  for (const named of [copy, ...copy.querySelectorAll('[id], [data-testid]')]) {
    named.removeAttribute('id')
    named.removeAttribute('data-testid')
  }
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  const { top, left, width, height } = el.getBoundingClientRect()
  const from = within.getBoundingClientRect()
  Object.assign(copy.style, { position: 'absolute', zIndex: '5', top: `${top - from.top}px`, left: `${left - from.left}px`, width: `${width}px`, height: `${height}px`, margin: '0', transformOrigin: '0 0', pointerEvents: 'none' })
  return copy
}

let flying: HTMLElement[] = []

/** From the list to all the courses, or back: each icon that stands in both flies from its one place to the other. */
export function fly(library: HTMLElement, change: () => void): void {
  for (const copy of flying) copy.remove()
  flying = []
  if (typeof library.animate !== 'function') return change()
  const icons = () => new Map([...library.querySelectorAll<HTMLElement>('[data-icon]')].flatMap(el => {
    const box = el.getBoundingClientRect()
    return box.bottom > 0 && box.top < window.innerHeight && box.width > 0 ? [[el.dataset.icon!, { el, box }] as const] : []
  }))
  const beside = () => library.querySelector<HTMLElement>('.sx-library-beside')
  const before = icons()
  const reduced = prefersReducedMotion()
  const leaves = beside()
  const leaving = leaves && !reduced ? copyOf(leaves, library) : null
  change()
  const comes = beside()
  const timing = { duration: 460, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' }
  const words = { duration: 260, delay: 90, easing: 'ease-out', fill: 'backwards' as const }
  if (reduced) return void library.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 })
  const put = (copy: HTMLElement, frames: Keyframe[], how: KeyframeAnimationOptions) => {
    library.append(copy)
    flying.push(copy)
    const move = copy.animate(frames, { ...how, fill: 'both' })
    move.onfinish = () => copy.remove()
  }
  if (leaving && !comes) put(leaving, [{ opacity: 1 }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 240, easing: 'ease-out' })
  if (comes && !leaves) comes.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE })
  for (const [id, { el, box }] of icons()) {
    const from = before.get(id)?.box
    if (!from) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], words)
      continue
    }
    const copy = copyOf(el, library)
    put(copy, [{ transform: `translate(${from.left - box.left}px, ${from.top - box.top}px) scale(${from.width / box.width})` }, { transform: 'none' }], timing)
    el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: timing.duration })
  }
  for (const el of library.querySelectorAll('.sx-crow-words, .sx-cell-words, .sx-library-fold > button')) el.animate([{ opacity: 0 }, { opacity: 1 }], words)
}
