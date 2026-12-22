import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { startSynced } from '../ui/motion/clock'
import { keepUnder, letGo, type Mover } from './place'
import { PLACES } from './placeList'

/**
 * Going from one place to another. Home looks out over the land and stays there, whole; every other page is one solid
 * sheet that rises over it and sinks back down. Between two top-level pages the solid ground stays and the incoming page
 * glides in from its side on one shared clock (`html[data-travel]`). Sub-steps inside Create, Community, Profile, and
 * Settings own their own transitions, so this never collides with them. Lessons use their own door (lessonDoor.ts).
 */
export type Way = 'home' | 'into' | 'across'

const pathOf = (address: string) => address.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1') || '/'
const standsAlone = (path: string) => /^\/create\/edit\/|^\/connect$|^\/welcome$|\/lesson\//.test(path)

const CREATE_STEPS = /^\/create(\/(courses|ai|connect(\/[a-z-]+)?))?$/
const SETTINGS_SECTIONS = /^\/settings(\/(general|labs|about))?$/
const SETTINGS_COURSES = /^\/(settings\/(courses|extensions)|add)$/

/** Two addresses that live inside the same page surface, whose own transition handles the swap. */
function sameSurface(here: string, there: string): boolean {
  if (here === there) return true
  if (CREATE_STEPS.test(here) && CREATE_STEPS.test(there)) return true
  if (/^\/community(\/|$)/.test(here) && /^\/community(\/|$)/.test(there)) return true
  if (/^\/profile(\/|$)/.test(here) && /^\/profile(\/|$)/.test(there)) return true
  if (SETTINGS_SECTIONS.test(here) && SETTINGS_SECTIONS.test(there)) return true
  if (SETTINGS_COURSES.test(here) && SETTINGS_COURSES.test(there)) return true
  return false
}

/** Which way a move goes, or null when nothing at the shell level moves. */
export function wayBetween(from: string, to: string): Way | null {
  const [here, there] = [pathOf(from), pathOf(to)]
  if (standsAlone(here) || standsAlone(there) || sameSurface(here, there)) return null
  if (there === '/') return 'home'
  return here === '/' ? 'into' : 'across'
}

/** The side a page comes in from: its own side of the row, or right for deeper pages and left going back. */
export function sideOf(from: string, to: string, back: boolean): 1 | -1 {
  const placeOf = (address: string) => PLACES.findIndex(place => place.within.test(pathOf(address)))
  const [here, there] = [placeOf(from), placeOf(to)]
  if (here >= 0 && there >= 0 && here !== there) return there > here ? 1 : -1
  return back ? -1 : 1
}

/** The land behind the sheet goes with it, on the same clock (world.css). */
const TRAVEL_MS = 320
export const TRAVEL_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const OWN = { duration: TRAVEL_MS, easing: TRAVEL_EASE, fill: 'both' } as const
const TAIL_OUT = { duration: 90, easing: 'ease-out', fill: 'both' } as const
const TAIL_IN = { duration: 190, delay: 90, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' } as const
const ACROSS = { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' } as const
const SIDE_DESK = 26
const SIDE_PHONE = 18

const at = (selector: string) => document.querySelector<HTMLElement>(selector)

/** The halves of a closed S, or of the S in the bar: the same S at two sizes. */
const halves = () => [...document.querySelectorAll<HTMLElement>('.sx-dock[data-at="closed"] .sx-home-mark [data-half], .sx-shell-mark[data-active] [data-half]')]

const visibleRect = (el: Element | null | undefined): DOMRect | null => {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 ? rect : null
}

/** How much of a piece shows just now: a hidden one shows nothing, whatever its opacity. */
const shownOf = (el: Element | null | undefined): number => {
  if (!el) return 0
  const style = getComputedStyle(el)
  return style.visibility === 'hidden' ? 0 : Number(style.opacity)
}

/** The transform that stands a piece where another was, and its own. */
function from(piece: Element, was: DOMRect): Keyframe[] {
  const now = piece.getBoundingClientRect()
  if (!now.width || !now.height) return []
  return [
    { transform: `translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${was.width / now.width}, ${was.height / now.height})`, transformOrigin: '0 0' },
    { transform: 'translate(0px, 0px) scale(1, 1)', transformOrigin: '0 0' },
  ]
}

let travels = 0
let activeKind: Way | null = null
let running: Animation[] = []
let cancelStart: (() => void) | null = null
let activePage: HTMLElement | null = null
let activeCorner: HTMLElement | null = null

const clearCorner = () => {
  if (!activeCorner) return
  delete activeCorner.dataset.wordOut
  delete activeCorner.dataset.sFlight
  activeCorner = null
}

/** Stops any in-flight shell transition and clears clipPath; optionally preserves data-travel for seamless handoffs. */
export function stopTravel(releaseUnder = true, clearAttr = true): void {
  travels += 1
  if (cancelStart) {
    const stop = cancelStart
    cancelStart = null
    stop()
  } else {
    for (const animation of running) animation.cancel()
  }
  running = []
  activeKind = null
  if (activePage) {
    activePage.style.clipPath = ''
    activePage = null
  }
  clearCorner()
  if (releaseUnder) letGo()
  if (clearAttr && typeof document !== 'undefined') delete document.documentElement.dataset.travel
}

/**
 * Says that something is moving, so background work and pixel loops pause meanwhile (whenCalm.ts, pixelClock.ts).
 * Never lets a secondary turn (Search or Home fold) overwrite an active page travel.
 */
export function moving(way: string, ms: number): void {
  if (way === 'turn' && activeKind !== null) return
  const id = ++travels
  document.documentElement.dataset.travel = way
  window.setTimeout(() => {
    if (id === travels && activeKind === null) delete document.documentElement.dataset.travel
  }, ms)
}

/** How far down the sheet currently sits when interrupting a sheet transition, else `otherwise`. */
const depthOf = (page: HTMLElement, otherwise: number) =>
  activeKind === 'home' || activeKind === 'into' ? new DOMMatrixReadOnly(getComputedStyle(page).transform).f : otherwise

/**
 * Moves between places. Everything is read once, the next place is put on the page, and animations start paused at
 * frame 0 then play together on the next compositor-ready frame so even a throttled CPU plays the full curve smoothly.
 */
export const travel = (path: string): Mover => (to, show, back) => {
  const root = document.documentElement
  const way = wayBetween(path, to)
  const page = at('#site-main-content')
  if (!way || !page || prefersReducedMotion() || document.hidden || typeof page.animate !== 'function') {
    if (activeKind !== null || running.length > 0) stopTravel(true)
    return show()
  }

  if (way === 'across') {
    stopTravel(true, false)
    // Set before flushSync so layout effects triggered by show() (e.g. Search closing) cannot overwrite data-travel.
    activeKind = 'across'
    flushSync(() => {
      show()
      root.dataset.travel = 'across'
    })
    const motion = at('.sx-page-motion')
    if (!motion) {
      activeKind = null
      delete root.dataset.travel
      return
    }
    const shift = sideOf(path, to, back) * (window.innerWidth < 640 ? SIDE_PHONE : SIDE_DESK)
    const mine = [
      motion.animate(
        [
          { transform: `translate3d(${shift}px, 0, 0)`, opacity: 0.2 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        ],
        ACROSS,
      ),
    ]
    const id = ++travels
    activeKind = 'across'
    running = mine
    cancelStart = startSynced(mine, () => running === mine && id === travels)
    void Promise.allSettled(mine.map(animation => animation.finished)).then(() => {
      if (running !== mine || id !== travels) return
      stopTravel(false)
    })
    return
  }

  const into = way === 'into'
  const under = at('.sx-shell-bar')?.offsetHeight ?? 0
  const low = window.innerHeight - under
  const depth = depthOf(page, into ? low : 0)
  const corner = at('.sx-shell-start')
  const flown = halves().map(half => half.getBoundingClientRect())
  const prevWordS = corner?.querySelector<Element>('.sx-shell-word .sx-word-s')
  const prevWordTail = corner?.querySelector<Element>('.sx-shell-word .sx-word-tail')
  const prevMarkS = corner?.querySelector<Element>('.sx-shell-mark[data-active] > .sx-s')
  const cornerFrom = into ? visibleRect(prevWordS) : visibleRect(prevMarkS)
  const tailOpacity = shownOf(prevWordTail)

  stopTravel(false, false)
  // Set before flushSync so layout effects triggered by show() (Search closing, Home folding) never clobber data-travel.
  activeKind = way
  if (!into) keepUnder()
  flushSync(() => {
    show()
    // After `show`: it reads scroll depth, which would force an extra layout pass once this attribute is set.
    root.dataset.travel = way
  })

  // Old transforms were cancelled by stopTravel(false), so rect.top is the natural scrolled position.
  const hidden = Math.max(0, under - page.getBoundingClientRect().top)
  const apart = Boolean(at('.sx-home-stage[data-apart]'))

  activePage = page
  page.style.clipPath = hidden ? `inset(${hidden}px 0 -100vh)` : ''
  const mine: Animation[] = [
    page.animate([{ transform: `translateY(${depth}px)` }, { transform: `translateY(${into ? 0 : low}px)` }], OWN),
  ]

  if (!apart) {
    // Between a closed Home and a page, the giant S itself glides cleanly to or from the corner S.
    if (corner) {
      corner.dataset.sFlight = ''
      activeCorner = corner
    }
    const pieces = halves()
    if (pieces.length === flown.length) {
      pieces.forEach((piece, i) => {
        const frames = flown[i]!.width ? from(piece, flown[i]!) : []
        if (frames.length) mine.push(piece.animate(frames, OWN))
      })
    }
  } else if (corner && cornerFrom) {
    // Between an open Home and a page on desktop, Syntax's own S morphs smoothly into the corner S (and back) on the same clock.
    const wordS = corner.querySelector<Element>('.sx-shell-word .sx-word-s')
    const wordTail = corner.querySelector<Element>('.sx-shell-word .sx-word-tail')
    const markS = corner.querySelector<Element>('.sx-shell-mark[data-active] > .sx-s')
    if (into && markS) {
      const sFrames = from(markS, cornerFrom)
      if (sFrames.length) {
        corner.dataset.wordOut = ''
        activeCorner = corner
        mine.push(markS.animate(sFrames, OWN))
        if (wordTail && tailOpacity > 0.01) {
          mine.push(
            wordTail.animate(
              [
                { opacity: tailOpacity, transform: 'translateX(0px)' },
                { opacity: 0, transform: 'translateX(8px)' },
              ],
              TAIL_OUT,
            ),
          )
        }
      }
    } else if (!into && wordS) {
      const sFrames = from(wordS, cornerFrom)
      if (sFrames.length) {
        corner.dataset.sFlight = ''
        activeCorner = corner
        mine.push(wordS.animate(sFrames, OWN))
        if (wordTail) {
          mine.push(
            wordTail.animate(
              [
                { opacity: tailOpacity, transform: 'translateX(8px)' },
                { opacity: 1, transform: 'translateX(0px)' },
              ],
              TAIL_IN,
            ),
          )
        }
      }
    }
  }

  const id = ++travels
  activeKind = way
  running = mine
  cancelStart = startSynced(mine, () => running === mine && id === travels)
  void Promise.allSettled(mine.map(animation => animation.finished)).then(() => {
    if (running !== mine || id !== travels) return
    running = []
    activeKind = null
    cancelStart = null
    page.style.clipPath = ''
    activePage = null
    clearCorner()
    flushSync(letGo)
    if (id === travels) delete root.dataset.travel
    for (const animation of mine) animation.cancel()
  })
}
