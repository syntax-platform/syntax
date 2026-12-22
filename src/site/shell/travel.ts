import { useCallback, useRef } from 'react'
import { flushSync } from 'react-dom'

/**
 * Going from one place to another in the full-screen Syntax. A place rises over Home and drops
 * away again on the way back; every other place is pushed along by the next one. Each is whole while it moves, so two
 * pages are never read through each other. The S is one thing the whole time: it flies from Home's key to the bar and back. The browser holds both pictures
 * (View Transitions) and only transform and opacity move. shell.css has the motion. Lessons have their own door.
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

const FLIGHT_MS = 460
const S = '.sx-shell-home:not([data-state="closed"]) .sx-home-logo .sx-logo, .sx-shell-mark .sx-logo'

/** The S flies by transform alone. The browser's own way would resize it on every frame. */
function flyTheS(from: DOMRect | undefined, to: DOMRect | undefined) {
  if (!from?.width || !to?.width) return
  document.documentElement.animate(
    [
      { transform: `translate(${from.left}px, ${from.top}px) scale(${from.width / to.width})` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(1)` },
    ],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both', pseudoElement: '::view-transition-group(sx-s)' },
  )
}

let travels = 0

/** Navigation that moves between places. Off, with less motion, or in a browser without it, this is `navigate`. */
export function useTravel(on: boolean, navigate: (path: string) => void) {
  const latest = useRef({ on, navigate })
  latest.current = { on, navigate }
  return useCallback((to: string) => {
    const { on, navigate } = latest.current
    const way = on ? wayBetween(window.location.pathname, to) : null
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!way || still || document.hidden || typeof document.startViewTransition !== 'function') return navigate(to)

    const id = ++travels
    const root = document.documentElement
    const seat = () => document.querySelector(S)?.getBoundingClientRect()
    root.dataset.travel = way
    const from = seat()
    let arrived: DOMRect | undefined
    const run = document.startViewTransition(() => {
      flushSync(() => navigate(to))
      arrived = seat()
    })
    run.ready.then(() => flyTheS(from, arrived), () => undefined)
    run.finished.catch(() => undefined).finally(() => {
      if (id !== travels) return
      delete root.dataset.travel
      // The page is here already: its own way of coming in must not play now that the move is over.
      for (const page of document.querySelectorAll('.sx-shell-home, .sx-page-enter')) {
        for (const motion of page.getAnimations()) motion.finish()
      }
    })
  }, [])
}
