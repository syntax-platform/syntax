import { useCallback, useRef } from 'react'
import { flushSync } from 'react-dom'

/**
 * Going from one place to another in the full-screen Syntax. Home's land sinks out of the picture and the next place comes
 * up to meet you, and going Home it is the other way round; every other place is pushed along by the next one. The S is one
 * thing the whole time: it flies from Home's key to the bar and back. Only transform and opacity move, in shell.css, and
 * worlds.css for the Library. Lessons have their own door.
 */
type Place = 'home' | 'library' | 'community' | 'settings' | 'profile' | 'create' | 'course' | 'alone' | 'page'

export function placeOf(path: string): Place {
  const clean = path.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')
  if (clean === '/') return 'home'
  if (clean === '/library') return 'library'
  if (/^(\/settings)?\/community(\/|$)/.test(clean)) return 'community'
  if (/^\/(settings|add)(\/|$)/.test(clean)) return 'settings'
  if (/^\/profile(\/|$)/.test(clean)) return 'profile'
  if (/^\/create\/edit\/|^\/connect$|^\/welcome$|\/lesson\//.test(clean)) return 'alone'
  if (/^\/create(\/|$)/.test(clean)) return 'create'
  if (/^\/course\//.test(clean)) return 'course'
  return 'page'
}

/** How far in a place is. A place further in comes from the right, and going back it leaves the same way. */
const DEPTH: Record<Place, number> = { home: 0, library: 1, community: 2, create: 2, profile: 3, settings: 3, page: 3, course: 4, alone: 5 }

export type Way = 'home' | 'into' | 'ahead' | 'back'

/** Which way a move goes, or null when the page simply changes. */
export function wayBetween(from: string, to: string): Way | null {
  const [here, there] = [placeOf(from), placeOf(to)]
  if (here === there || here === 'alone' || there === 'alone') return null
  if (there === 'home') return 'home'
  if (here === 'home') return 'into'
  return DEPTH[there] < DEPTH[here] ? 'back' : 'ahead'
}

const FLIGHT_MS = 560
/** The land of the place you leave, and of the one you come to, are both still by now. */
const SETTLED_MS = 820
const S = '.sx-shell-home:not([data-state="closed"]) .sx-home-logo .sx-logo, .sx-shell-mark .sx-logo'

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))
/** iPhone and iPad browsers draw two held pictures of a page out of place, so there the next page alone is moved. */
const holdsPictures = () => typeof document.startViewTransition === 'function' && !window.CSS?.supports?.('-webkit-touch-callout', 'none')

/** The S of the place you come to starts where the other one was, so there is only ever one. */
function flyTheS(logo: Element, from: DOMRect) {
  const to = logo.getBoundingClientRect()
  if (!from.width || !to.width) return
  logo.animate(
    [{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
  )
}

let travels = 0

/** Navigation that moves between places. Off, with less motion, or in a browser without it, this is `navigate`. */
export function useTravel(on: boolean, navigate: (path: string) => void) {
  const latest = useRef({ on, navigate })
  latest.current = { on, navigate }
  return useCallback((to: string) => {
    const { on, navigate } = latest.current
    const from = window.location.pathname
    const way = on ? wayBetween(from, to) : null
    const root = document.documentElement
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!way || still || document.hidden || typeof root.animate !== 'function') return navigate(to)

    const id = ++travels
    const arrive = () => {
      if (id !== travels) return
      // The page is here already: its own way of coming in must not play now that the move is over.
      for (const page of document.querySelectorAll('.sx-shell-home, .sx-page-enter')) {
        for (const motion of page.getAnimations()) motion.finish()
      }
      delete root.dataset.travel
      delete root.dataset.travelFrom
    }

    root.dataset.travel = way
    root.dataset.travelFrom = placeOf(from)
    if ((way === 'ahead' || way === 'back') && holdsPictures()) {
      document.startViewTransition(() => flushSync(() => navigate(to))).finished.catch(() => undefined).finally(arrive)
      return
    }
    const start = document.querySelector(S)?.getBoundingClientRect()
    flushSync(() => navigate(to))
    const logo = document.querySelector(S)
    if (way !== 'ahead' && way !== 'back' && start && logo) flyTheS(logo, start)
    void wait(SETTLED_MS).then(arrive)
  }, [])
}
