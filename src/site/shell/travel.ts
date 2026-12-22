import { useCallback, useRef } from 'react'
import { flushSync } from 'react-dom'

/**
 * Going from one place to another. Home looks out over the land and every other page is the ground below it, so going in
 * the ground comes up over the land, and going Home it sinks again to where Home's own ground stands. The S is one thing the whole time: its
 * two halves close and fly to the bar, or fly out of it and open. Between two pages the land holds still and only what
 * is on the ground changes. Lessons have their own door (lessonDoor.ts).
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
const halves = () => [...document.querySelectorAll<SVGElement>('.sx-home:not([data-state="closed"]) .sx-s-half, .sx-shell-mark .sx-s-half')]

/** Starts each half where its twin was on the page before, and lets it go to its own place. */
function flyHalves(from: DOMRect[]) {
  halves().forEach((half, index) => {
    const was = from[index]
    const now = half.getBoundingClientRect()
    if (!was?.width || !now.width) return
    const own = getComputedStyle(half).transform
    const { a: scale, e: x, f: y } = new DOMMatrixReadOnly(own === 'none' ? undefined : own)
    const box = now.width / scale
    half.animate(
      [{ transform: `translate(${was.left - (now.left - x)}px, ${was.top - (now.top - y)}px) scale(${was.width / box})` }, { transform: own }],
      OWN,
    )
  })
}

/** A still copy of the page being left, so it can go while the next one is already in its place. */
function copyOf(page: HTMLElement): HTMLElement {
  const copy = page.cloneNode(true) as HTMLElement
  const drawn = page.querySelectorAll('canvas')
  copy.querySelectorAll('canvas').forEach((canvas, i) => {
    if (drawn[i]?.width) canvas.getContext('2d')?.drawImage(drawn[i], 0, 0)
  })
  copy.removeAttribute('id')
  copy.style.padding = getComputedStyle(page).padding
  copy.classList.add('sx-ground-left')
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

const height = (el: HTMLElement | null) => {
  const moved = el ? getComputedStyle(el).transform : 'none'
  return moved === 'none' ? 0 : new DOMMatrixReadOnly(moved).f
}

let travels = 0

/** Navigation that moves between places. With less motion, or in a browser without it, this is `navigate`. */
export function useTravel(navigate: (path: string) => void) {
  const latest = useRef(navigate)
  latest.current = navigate
  return useCallback((to: string) => {
    const go = latest.current
    const root = document.documentElement
    const way = wayBetween(window.location.pathname, to)
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const page = at('#site-main-content')
    if (!way || !page || still || document.hidden || typeof page.animate !== 'function') return go(to)

    if (way === 'across') {
      flushSync(() => go(to))
      for (const part of page.children) part.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: TRAVEL_EASE })
      return
    }

    const id = ++travels
    const marks = halves().map(half => half.getBoundingClientRect())
    const bar = at('.sx-shell-bar')?.offsetHeight ?? 0
    root.dataset.travel = way
    if (way === 'into') {
      const rise = (at('.sx-home-ground')?.getBoundingClientRect().top ?? window.innerHeight) - bar
      flushSync(() => go(to))
      page.animate([{ transform: `translateY(${Math.max(0, rise)}px)` }, { transform: 'none' }], OWN)
    } else {
      const from = height(page)
      const scrolled = window.scrollY
      const left = copyOf(page)
      const scrolls = [...page.querySelectorAll<HTMLElement>('.sx-library-side, .sx-library-beside')].map(el => el.scrollTop)
      flushSync(() => go(to))
      page.parentElement!.append(left)
      left.style.top = `${bar - scrolled}px`
      left.querySelectorAll<HTMLElement>('.sx-library-side, .sx-library-beside').forEach((el, i) => { el.scrollTop = scrolls[i] ?? 0 })
      const sink = (at('.sx-home-ground')?.offsetTop ?? window.innerHeight) - bar
      left.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${sink + scrolled}px)` }], { ...OWN, fill: 'forwards' }).finished
        .catch(() => undefined)
        .finally(() => left.remove())
      for (const part of left.children) part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' })
    }
    flyHalves(marks)
    window.setTimeout(() => {
      if (id === travels) delete root.dataset.travel
    }, TRAVEL_MS + 40)
  }, [])
}
