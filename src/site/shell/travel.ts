import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { whenIdle } from '../core/whenIdle'
import { fromFirstPicture } from '../ui/motion/firstPicture'
import { cameByHand, keepUnder, letGo, type Mover } from './place'
import { PLACES } from './placeList'

/**
 * Going from one place to another. Between Home and a page one thing moves: the page, a whole sheet,
 * which rises over Home and sinks off it again, and the bar moves with it. The movement
 * itself is transitions on one clock (sheet.css), so it can turn round anywhere; this only says when it begins (`data-travel` on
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
/** What the style sheets move for the move that is on. */
let onTheWay: Animation[] = []
/** The next move, while the one before it stands still where it was seen last. */
let waiting: (() => void) | null = null

function goOn(): void {
  const next = waiting
  waiting = null
  next?.()
}

function end(page = document.getElementById('site-main-content')): void {
  moves += 1
  delete document.documentElement.dataset.travel
  onTheWay = []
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

/** Everything the style sheets have just set going. */
const begun = () => (document.getAnimations?.() ?? []).filter(item => item instanceof CSSTransition && (item.pending || item.currentTime === 0))

/** Something inside a place moves for `ms`: Home opens, Search opens. A move between places is never cut short by it. */
export function moving(ms: number): void {
  const { travel } = document.documentElement.dataset
  if ((travel !== undefined && travel !== 'turn') || cameByHand()) return
  const done = mark('turn')
  onTheWay = begun()
  done(fromFirstPicture(onTheWay).then(() => new Promise(resolve => window.setTimeout(resolve, ms))))
}

/**
 * Stops everything where it is seen at this moment. The page's own clock stands still while something is worked out and
 * the screen's does not, so what turned round from there would first jump back by all that had been drawn since.
 */
function standStill(): void {
  if (!onTheWay.length) return
  const picture = 1000 / 60
  const late = performance.now() - Number(document.timeline.currentTime) + picture
  for (const item of onTheWay) {
    if (item.playState !== 'running') continue
    const at = Number(item.currentTime) + late
    item.pause()
    item.currentTime = at
  }
}

/** How long a move takes and its curve, as the style sheets have them (tokens.css). */
function clock(): { duration: number; easing: string } {
  const style = getComputedStyle(document.documentElement)
  return { duration: parseFloat(style.getPropertyValue('--sx-travel')) || 320, easing: style.getPropertyValue('--sx-ease-place').trim() || 'ease-out' }
}

export const travel = (path: string): Mover => (to, show, back) => {
  // Pressed again within one picture: the press before it is done with first.
  goOn()
  const way = wayBetween(path, to)
  const page = document.getElementById('site-main-content')
  if (!way || !page?.getAnimations || prefersReducedMotion() || document.hidden) {
    if (document.documentElement.dataset.travel !== undefined) end()
    return show()
  }
  const go = () => {
    const before = onTheWay
    if (pathOf(to) === '/') keepUnder()
    const until = mark(way)
    flushSync(show)
    const { duration, easing } = clock()
    const moves: Animation[] = []
    if (way === 'across') {
      // The page that arrived is already in place; the glide is only a transform, so it can run on the compositor.
      const content = page.querySelector<HTMLElement>('.sx-page-motion')
      const glide = content?.animate([{ transform: `translateX(${sideOf(path, to, back) * 26}px)` }, { transform: 'none' }], { duration, easing })
      if (glide) moves.push(glide)
    } else {
      // What was scrolled away above the page stays out of sight while the page is on its way.
      page.style.clipPath = window.scrollY > 0 ? `inset(${window.scrollY}px 0 0)` : ''
      moves.push(...page.getAnimations())
    }
    // What only turned round would take as long as it had been gone, and leave the rest behind: it is one clock for all.
    onTheWay = begun()
    for (const { effect } of onTheWay) if (effect?.getTiming().easing === easing) effect.updateTiming({ duration })
    // What was on its way to the same place as now goes on from where it stood.
    onTheWay.push(...before.filter(item => item.playState === 'paused' && !onTheWay.includes(item)))
    const all = [...new Set([...moves, ...onTheWay])]
    void fromFirstPicture(all)
    until(Promise.all(all.map(item => item.finished)))
  }
  if (document.documentElement.dataset.travel === undefined) return go()
  standStill()
  waiting = go
  requestAnimationFrame(goOn)
}
