import type { MouseEvent } from 'react'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

const MS = 520
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** What is on its way in one list: what each is going to be, and how it gets there. */
interface Going {
  want: Map<HTMLDetailsElement, boolean>
  moves: Animation[]
}
const going = new WeakMap<Element, Going>()

const shiftOf = (el: Element) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
const topOf = (el: Element) => el.getBoundingClientRect().top
/** The box that is cut off, and what stands still in it. */
const boxOf = (details: HTMLDetailsElement) => details.lastElementChild as HTMLElement

function scrollerOf(root: Element): Element {
  return root.closest('.sx-sheet-scroll') ?? document.scrollingElement ?? document.documentElement
}

/** Everything that has to make room: what stands after it, at every level up to the list. */
function after(details: Element, root: Element): Element[] {
  const found: Element[] = []
  for (let el = details; el !== root; el = el.parentElement!) for (let next = el.nextElementSibling; next; next = next.nextElementSibling) found.push(next)
  return found
}

/**
 * Opens or closes the <details> of a pressed <summary>, and with `swap` closes the one that was open among its neighbours.
 * What was pressed stays under the finger, what follows glides, and the words are uncovered or covered by it, both ways
 * alike. The page is measured once at the press. After that only transform and opacity change, until it has come to rest.
 * A press while it moves turns it round from where it is.
 */
export function fold(event: MouseEvent<HTMLElement>, swap = false): void {
  const summary = event.currentTarget
  const pressed = summary.parentElement as HTMLDetailsElement
  const root = pressed.closest<HTMLElement>('[data-folds]')
  if (!root) return
  event.preventDefault()
  const now = going.get(root)
  const want = new Map(now?.want)
  const opens = !(want.get(pressed) ?? pressed.open)
  want.set(pressed, opens)
  if (swap && opens) for (const other of pressed.closest('ul')!.querySelectorAll<HTMLDetailsElement>(':scope > li > details')) if (other !== pressed && (want.get(other) ?? other.open)) want.set(other, false)

  const scroller = scrollerOf(root)
  const was = topOf(summary)
  if (typeof root.animate !== 'function' || prefersReducedMotion()) {
    for (const [details, open] of want) details.open = open
    scroller.scrollTop += topOf(summary) - was
    return
  }

  // In a pop-up the window keeps its height, so nothing jumps.
  const sheet = root.closest<HTMLElement>('.sx-sheet-scroll')
  if (sheet) sheet.style.flex = `0 1 ${sheet.offsetHeight}px`

  // Where everything is seen now, also half way.
  const all = [...want.keys()]
  const moving = [...new Set(all.flatMap(details => after(details, root)))]
  const seen = moving.map(topOf)
  const rootWas = shiftOf(root)
  const cutWas = all.map(details => (details.open ? shiftOf(boxOf(details)) : null))
  const fadeWas = all.map(details => (details.open ? Number(getComputedStyle(boxOf(details).firstElementChild!).opacity) : 0))
  for (const move of now?.moves ?? []) move.cancel()

  // Where it stands with all of them open, which is how it is laid out until the end, and where it will stand.
  const scrolled = scroller.scrollTop
  for (const details of all) details.open = true
  const tall = all.map(details => boxOf(details).offsetHeight)
  const open = moving.map(topOf)
  for (const [details, stays] of want) details.open = stays
  const ends = moving.map(el => topOf(el) + scroller.scrollTop - scrolled)
  const rests = topOf(summary) + scroller.scrollTop - scrolled
  const most = scroller.scrollHeight - scroller.clientHeight
  for (const details of all) details.open = true
  scroller.scrollTop = scrolled
  for (const [details, stays] of want) details.toggleAttribute('data-closing', !stays)

  // What was pressed stays where it is, as far as the page can scroll. The page is only scrolled at the end.
  const shift = scrolled - Math.min(Math.max(scrolled + rests - was, 0), Math.max(most, 0))
  const moves: Animation[] = []
  const slide = (el: Element, from: number, to: number) => {
    if (Math.abs(from) > 0.5 || Math.abs(to) > 0.5) moves.push(el.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: MS, easing: EASE, fill: 'both' }))
  }
  slide(root, rootWas, shift)
  for (const still of root.querySelectorAll('[data-stays]')) slide(still, -rootWas, -shift)
  moving.forEach((el, i) => slide(el, seen[i]! - open[i]! - rootWas, ends[i]! - open[i]!))
  all.forEach((details, i) => {
    const box = boxOf(details), words = box.firstElementChild!
    const from = cutWas[i] ?? -tall[i]!, to = want.get(details) ? 0 : -tall[i]!
    box.style.overflowY = 'clip'
    slide(box, from, to)
    slide(words, -from, -to)
    // A sheet over its banner only slides: faded, the banner's foot would show through it.
    if (!words.matches('.sx-deck-more')) moves.push(words.animate([{ opacity: fadeWas[i] }, { opacity: want.get(details) ? 1 : 0 }], { duration: MS * 0.7, easing: 'ease-out', fill: 'both' }))
  })

  const mine: Going = { want, moves }
  going.set(root, mine)
  void Promise.all(moves.map(move => move.finished)).then(() => {
    if (going.get(root) !== mine) return
    going.delete(root)
    const at = scroller.scrollTop
    for (const [details, stays] of want) {
      details.open = stays
      details.removeAttribute('data-closing')
      boxOf(details).style.overflowY = ''
    }
    for (const move of moves) move.cancel()
    if (shift) scroller.scrollTop = at - shift
    if (opens && sheet) pressed.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, () => {})
}
