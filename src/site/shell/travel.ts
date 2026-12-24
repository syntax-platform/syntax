import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { whenIdle } from '../core/whenIdle'
import { keepUnder, letGo, type Mover } from './place'
import { PLACES } from './placeList'

/**
 * Going from one place to another. Between Home and a page one thing moves: the page, a whole sheet,
 * which rises over Home and sinks off it again. Everything else is there from the first picture. The movement
 * itself is one transition in sheet.css, so it can turn round anywhere; this only says when it begins (`data-travel` on
 * `<html>`) and clears up when it has ended. Between two pages the new one glides in a little from its side. Steps inside
 * one page and lessons (lessonDoor.ts) move by themselves.
 */
export type Way = 'sheet' | 'across'

const pathOf = (address: string) => address.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1') || '/'
const standsAlone = (path: string) => /^\/create\/edit\/|^\/connect$|^\/welcome$|\/lesson\//.test(path)

/** Addresses inside one of these are steps of one page, which moves between them itself. */
const SURFACES = [
  /^\/create(\/(courses|ai|connect(\/[a-z-]+)?))?$/,
  /^\/community(\/|$)/,
  /^\/profile(\/|$)/,
  /^\/settings(\/(general|labs|about))?$/,
  /^\/(settings\/(courses|extensions)|add)$/,
]

/** Which way a move goes, or null when nothing moves. */
export function wayBetween(from: string, to: string): Way | null {
  const [here, there] = [pathOf(from), pathOf(to)]
  if (here === there || standsAlone(here) || standsAlone(there)) return null
  if (SURFACES.some(surface => surface.test(here) && surface.test(there))) return null
  return here === '/' || there === '/' ? 'sheet' : 'across'
}

/** A page comes in from its own side of the row, or else from the right going on and from the left going back. */
export function sideOf(from: string, to: string, back: boolean): 1 | -1 {
  const [here, there] = [from, to].map(address => PLACES.findIndex(place => place.within.test(pathOf(address))))
  if (here! >= 0 && there! >= 0) return there! > here! ? 1 : -1
  return back ? -1 : 1
}

let moves = 0

function end(page = document.getElementById('site-main-content')): void {
  moves += 1
  delete document.documentElement.dataset.travel
  if (page) page.style.clipPath = ''
  // The page that left is out of sight; taking it apart can wait until nothing is seen to stand still for it.
  const mine = moves
  whenIdle(() => mine === moves && letGo())
}

/** Marks that something moves until `done`: the planets wait for it (ui/planet/scheduler.ts). */
function mark(way: string): (done: Promise<unknown>) => void {
  const mine = ++moves
  document.documentElement.dataset.travel = way
  const over = () => void (mine === moves && end())
  return done => void done.then(over, over)
}

/**
 * Holds what has just begun to move until its first picture is on the screen. A phone takes a tenth of a second to paint one,
 * and its clock would run on meanwhile: the larger part of the movement was over before any of it was seen.
 */
function fromFirstPicture(glide?: Animation): Promise<void> {
  const held = (document.getAnimations?.() ?? []).filter(item => item === glide || (item instanceof CSSTransition && (item.pending || item.currentTime === 0)))
  for (const item of held) item.pause()
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    // One that was turned round meanwhile has another in its place.
    for (const item of held) if (item.playState === 'paused') item.play()
    resolve()
  })))
}

/** Something inside a place moves for `ms`: Home opens, Search opens. A move between places is never cut short by it. */
export function moving(ms: number): void {
  const { travel } = document.documentElement.dataset
  if (travel !== undefined && travel !== 'turn') return
  mark('turn')(fromFirstPicture().then(() => new Promise(resolve => window.setTimeout(resolve, ms))))
}

export const travel = (path: string): Mover => (to, show, back) => {
  const way = wayBetween(path, to)
  const page = document.getElementById('site-main-content')
  if (!way || !page?.getAnimations || prefersReducedMotion() || document.hidden) {
    if (document.documentElement.dataset.travel !== undefined) end()
    return show()
  }
  if (pathOf(to) === '/') keepUnder()
  const until = mark(way)
  flushSync(show)
  if (way === 'across') {
    // The page that arrived is already in place; the glide is only a transform, so it can run on the compositor.
    const shift = sideOf(path, to, back) * (window.innerWidth < 640 ? 18 : 26)
    const content = page.querySelector<HTMLElement>('.sx-page-motion')
    if (content) content.style.willChange = 'transform'
    const glide = content?.animate([{ transform: `translateX(${shift}px)` }, {}], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    void fromFirstPicture(glide)
    return until(Promise.resolve(glide?.finished).finally(() => {
      if (content) content.style.willChange = ''
    }))
  }
  // What was scrolled away above the page stays out of sight while the page is on its way.
  page.style.clipPath = window.scrollY > 0 ? `inset(${window.scrollY}px 0 0)` : ''
  const moved = page.getAnimations().map(animation => animation.finished)
  void fromFirstPicture()
  until(Promise.all(moved))
}
