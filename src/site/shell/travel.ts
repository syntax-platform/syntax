import { flushSync } from 'react-dom'
import { carriedNow, carry, putDown } from './carry'
import { keepUnder, letGo, type Mover } from './place'
import { PLACES } from './placeList'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

/**
 * Going from one place to another. Home looks out over the land and stays there, whole; every other page is one solid
 * sheet that is laid over it, from below, and goes down again. Nothing is ever seen through. The course that is open on
 * both sides goes along as one thing (carry.ts), and the row of places over them changes by itself (row/Row.tsx). Between
 * two pages the ground stays and the next one comes in from its side of the row. Lessons have their own door
 * (lessonDoor.ts).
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

/** The side a page comes in from: its own side of the row, or, for pages further in, the right, and back to the left. */
export function sideOf(from: string, to: string, back: boolean): 1 | -1 {
  const placeOf = (address: string) => PLACES.findIndex(place => place.within.test(pathOf(address)))
  const [here, there] = [placeOf(from), placeOf(to)]
  if (here >= 0 && there >= 0 && here !== there) return there > here ? 1 : -1
  return back ? -1 : 1
}

export const TRAVEL_MS = 560
export const TRAVEL_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const OWN = { duration: TRAVEL_MS, easing: TRAVEL_EASE } as const
/** How far a page comes in from its side: far enough to say which, and it is there before you look for it. */
const SIDE = 40
const ACROSS = { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } as const

const at = (selector: string) => document.querySelector<HTMLElement>(selector)

/** The halves of a closed S, or of the S in the bar: the same S at two sizes. */
const halves = () => [...document.querySelectorAll<HTMLElement>('.sx-dock[data-at="closed"] .sx-home-mark [data-half], .sx-shell-mark [data-half]')]

/** The transform that stands a piece where another was, and its own. */
function from(piece: HTMLElement, was: DOMRect): Keyframe[] {
  const now = piece.getBoundingClientRect()
  return [
    { transform: `translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${was.width / now.width}, ${was.height / now.height})`, transformOrigin: '0 0' },
    { transform: 'translate(0px, 0px) scale(1, 1)', transformOrigin: '0 0' },
  ]
}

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

/** How far down the sheet is just now, or `otherwise` when it is not on its way. */
const depthOf = (page: HTMLElement, otherwise: number) => (running.length ? new DOMMatrixReadOnly(getComputedStyle(page).transform).f : otherwise)

/**
 * Moves between places. Everything is read once, the next place is put on the page, and from then on only transforms and
 * the opacity of a few words change, on one clock. Asked for again on the way, it starts from where things are. With less
 * motion, or in a browser without it, the next place is simply shown.
 */
export const travel = (path: string): Mover => (to, show, back) => {
  const root = document.documentElement
  const way = wayBetween(path, to)
  const page = at('#site-main-content')
  if (!way || !page || prefersReducedMotion() || document.hidden || typeof page.animate !== 'function') return show()

  if (way === 'across') {
    flushSync(show)
    at('.sx-page-motion')?.animate([{ transform: `translateX(${sideOf(path, to, back) * SIDE}px)` }, { transform: 'translateX(0)' }], ACROSS)
    return
  }

  const into = way === 'into'
  const under = at('.sx-shell-bar')?.offsetHeight ?? 0
  const low = window.innerHeight - under
  const depth = depthOf(page, into ? low : 0)
  const carried = carriedNow()
  const flown = halves().map(half => half.getBoundingClientRect())

  for (const animation of running) animation.cancel()
  if (!into) keepUnder()
  root.dataset.travel = way
  flushSync(show)

  // The part of a page that is scrolled under the bar stays unseen as it goes down.
  const hidden = Math.max(0, under - page.getBoundingClientRect().top)
  const open = Boolean(at('.sx-home-stage[data-apart]'))
  const moves = open ? carry(into ? 'into' : 'home', carried, under, OWN) : (putDown(), [])
  const pieces = open ? [] : halves()
  const flights = pieces.length === flown.length ? pieces.map((piece, i) => (flown[i]!.width ? from(piece, flown[i]!) : null)) : []

  if (hidden) page.style.clipPath = `inset(${hidden}px 0 -100vh)`
  running = [
    page.animate([{ transform: `translateY(${depth}px)` }, { transform: `translateY(${into ? 0 : low}px)` }], { ...OWN, fill: 'both' }),
    ...moves,
    ...flights.flatMap((frames, i) => (frames ? [pieces[i]!.animate(frames, OWN)] : [])),
  ]
  // In a hand the arrow stood where the S comes.
  if (into && open && window.innerWidth < 900) running.push(at('.sx-shell-mark')!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 60, fill: 'backwards' }))

  const id = ++travels
  const mine = running
  void Promise.allSettled(mine.map(animation => animation.finished)).then(() => {
    // Home can be opened or closed on the way, which is a movement of its own and ends by itself.
    if (running !== mine) return
    running = []
    page.style.clipPath = ''
    flushSync(letGo)
    if (id === travels) delete root.dataset.travel
    for (const animation of mine) animation.cancel()
    putDown()
  })
}
