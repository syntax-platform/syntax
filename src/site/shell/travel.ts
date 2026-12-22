import { flushSync } from 'react-dom'
import { keepUnder, letGo, type Mover } from './place'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

/**
 * Going from one place to another. Home looks out over the land and every other page is the ground below it, so going in
 * the ground comes up over the land, and going Home it sinks to where Home's own ground stands. The ground is one plain
 * element of the shell; a page's words stay in their place on it and only come and go. The S is one thing the whole
 * time: its two halves close and fly to the bar, or fly out of it and open. Lessons have their own door (lessonDoor.ts).
 */
export type Way = 'home' | 'into' | 'across'

const pathOf = (address: string) => address.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')
const standsAlone = (path: string) => /^\/create\/edit\/|^\/connect$|^\/welcome$|\/lesson\//.test(path)

/** Which way a move goes, or null when nothing moves: the same page, or a page with the window to itself. */
export function wayBetween(from: string, to: string): Way | null {
  const [here, there] = [pathOf(from), pathOf(to)]
  if (here === there || standsAlone(here) || standsAlone(there)) return null
  if (there === '/') return 'home'
  return here === '/' ? 'into' : 'across'
}

export const TRAVEL_MS = 560
export const TRAVEL_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const OWN = { duration: TRAVEL_MS, easing: TRAVEL_EASE } as const

const at = (selector: string) => document.querySelector<HTMLElement>(selector)
/** The halves of the S with their ground, and the pieces of the notch the places stand on, by what each one is. */
function flying(): Map<string, HTMLElement> {
  const shown = document.querySelectorAll<HTMLElement>('.sx-home[data-state="open"] :is([data-half], [data-piece]), .sx-shell-bar :is([data-half], [data-piece])')
  return new Map([...shown].map(piece => [`${piece.className} ${piece.dataset.half ?? piece.dataset.piece}`, piece]))
}

/** Starts each piece where its twin was on the page before, and lets it go to its own place. */
function fly(from: Map<string, DOMRect>) {
  for (const [name, piece] of flying()) {
    const was = from.get(name)
    const now = piece.getBoundingClientRect()
    if (!was?.width || !now.width) continue
    const style = getComputedStyle(piece)
    const own = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform)
    const [ox = 0, oy = 0] = style.transformOrigin.split(' ').map(parseFloat)
    const [sx, sy] = [(was.width / now.width) * own.a, (was.height / now.height) * own.d]
    const x = was.left - (now.left - own.e - ox * (1 - own.a)) - ox * (1 - sx)
    const y = was.top - (now.top - own.f - oy * (1 - own.d)) - oy * (1 - sy)
    piece.animate([{ transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})` }, { transform: style.transform === 'none' ? 'translate(0px, 0px) scale(1, 1)' : style.transform }], OWN)
  }
}

const opacity = (el: HTMLElement | null) => (el ? Number(getComputedStyle(el).opacity) : 0)
const top = (el: HTMLElement | null) => el?.getBoundingClientRect().top

/** The words of what is left are gone before the words of what comes are seen, so two pages are never read at once. */
const LEAVES = { duration: 130, easing: 'ease-out', fill: 'both' } as const
const COMES = { duration: 220, delay: 170, easing: 'ease-out', fill: 'both' } as const

let travels = 0
let running: Animation[] = []

/** Says that something is moving, so that nothing else is loaded, measured or drawn meanwhile (whenCalm.ts, pixelClock.ts). */
export function moving(way: string, ms = TRAVEL_MS): void {
  const id = ++travels
  document.documentElement.dataset.travel = way
  window.setTimeout(() => {
    if (id === travels) delete document.documentElement.dataset.travel
  }, ms)
}

/**
 * Moves between places. Everything is read once, the next place is put on the page, and from then on only transforms and
 * opacity change, on one clock. Asked for again on the way, it starts from where things are. With less motion, or in a
 * browser without it, the next place is simply shown.
 */
export const travel = (from: string): Mover => (to, show) => {
  const root = document.documentElement
  const way = wayBetween(from, to)
  const page = at('#site-main-content')
  if (!way || !page || prefersReducedMotion() || document.hidden || typeof page.animate !== 'function') return show()

  if (way === 'across') {
    flushSync(show)
    page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' })
    return
  }

  const pieces = new Map([...flying()].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  const bar = at('.sx-shell-bar')?.offsetHeight ?? 0
  const travelling = running.length > 0
  const seen = { page: travelling ? opacity(page) : 1, home: travelling ? opacity(at('.sx-home-scroll')) : 1 }
  const closed = !at('.sx-home-stage[data-apart]')
  const stands = travelling ? top(at('.sx-ground')) : way === 'home' ? bar : closed ? undefined : top(at('.sx-home-ground'))

  for (const animation of running) animation.cancel()
  if (way === 'home') keepUnder()
  root.dataset.travel = way
  flushSync(show)

  const ground = at('.sx-ground')
  const home = at('.sx-home-scroll')
  const goes = way === 'into' ? bar : at('.sx-home-stage[data-apart]') ? at('.sx-home-ground')?.offsetTop : undefined
  const place = (y = window.innerHeight) => ({ transform: `translateY(${Math.max(bar, y)}px)` })
  const move = ground?.animate([place(stands), place(goes)], { ...OWN, fill: 'both' })
  running = [
    move,
    page.animate([{ opacity: way === 'into' ? (travelling ? seen.page : 0) : seen.page }, { opacity: way === 'into' ? 1 : 0 }], way === 'into' ? COMES : LEAVES),
    home?.animate([{ opacity: way === 'home' ? (travelling ? seen.home : 0) : seen.home }, { opacity: way === 'home' ? 1 : 0 }], way === 'home' ? COMES : LEAVES),
    // Out of a closed S the notch is still small when the words are asked for.
    ...(way === 'into' && closed ? [...document.querySelectorAll('.sx-shell-bar .sx-place')].map(word => word.animate([{ opacity: 0 }, { opacity: 1 }], COMES)) : []),
  ].filter(animation => animation !== undefined)
  fly(pieces)
  const id = ++travels
  const mine = running
  void Promise.allSettled(mine.map(animation => animation.finished)).then(() => {
    if (id !== travels) return
    flushSync(letGo)
    delete root.dataset.travel
    running = []
    for (const animation of mine) animation.cancel()
  })
}
