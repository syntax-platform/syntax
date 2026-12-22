import { flushSync } from 'react-dom'
import type { Mover } from './place'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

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
/** The halves of the S with their ground, and the pieces of the notch the places stand on, by what each one is. */
function flying(): Map<string, HTMLElement> {
  const shown = document.querySelectorAll<HTMLElement>('.sx-home:not([data-state="closed"]) :is([data-half], [data-piece]), .sx-shell-bar :is([data-half], [data-piece])')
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

/** Moves between places. With less motion, or in a browser without it, the next one is simply shown. */
export const travel = (from: string): Mover => (to, show, back) => {
  const root = document.documentElement
  const way = wayBetween(from, to)
  const page = at('#site-main-content')
  if (!way || !page || prefersReducedMotion() || document.hidden || typeof page.animate !== 'function') return show()

  if (way === 'across') {
    flushSync(show)
    for (const part of page.children) part.animate([{ opacity: 0, transform: `translateY(${back ? -14 : 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: TRAVEL_EASE })
    return
  }

  const id = ++travels
  const pieces = new Map([...flying()].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  const bar = at('.sx-shell-bar')?.offsetHeight ?? 0
  root.dataset.travel = way
  let moving: Animation
  if (way === 'into') {
    const rise = (at('.sx-home-ground')?.getBoundingClientRect().top ?? window.innerHeight) - bar
    flushSync(show)
    moving = page.animate([{ transform: `translateY(${Math.max(0, rise)}px)` }, { transform: 'none' }], OWN)
  } else {
    const from = height(page)
    const scrolled = window.scrollY
    const left = copyOf(page)
    const scrolls = [...page.querySelectorAll<HTMLElement>('.sx-library-side, .sx-library-beside')].map(el => el.scrollTop)
    flushSync(show)
    page.parentElement!.append(left)
    left.style.top = `${bar - scrolled}px`
    left.querySelectorAll<HTMLElement>('.sx-library-side, .sx-library-beside').forEach((el, i) => { el.scrollTop = scrolls[i] ?? 0 })
    const sink = (at('.sx-home-ground')?.offsetTop ?? window.innerHeight) - bar
    moving = left.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${sink + scrolled}px)` }], { ...OWN, fill: 'forwards' })
    void moving.finished.catch(() => undefined).then(() => left.remove())
    for (const part of left.children) part.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' })
  }
  fly(pieces)
  void moving.finished.catch(() => undefined).then(() => {
    if (id === travels) delete root.dataset.travel
  })
}
