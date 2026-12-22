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

/** The house's name among the pieces below. */
const HOUSE = 'sx-house house home'

const at = (selector: string) => document.querySelector<HTMLElement>(selector)
/** The halves of the S with their ground, the pieces of the grounds the places stand on and the house, by what each is. */
function flying(): Map<string, HTMLElement> {
  const shown = document.querySelectorAll<HTMLElement>('.sx-home[data-state="open"] :is([data-half], [data-piece]), .sx-shell-bar :is([data-half], [data-piece]:not([data-piece="mark"]))')
  return new Map([...shown].map(piece => [[piece.className, piece.dataset.half ?? piece.dataset.piece, piece.closest<HTMLElement>('[data-ground]:not(.sx-shell)')?.dataset.ground].join(' '), piece]))
}

type Place = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/** The transform that stands a piece somewhere else, and its own. */
function standAt(piece: HTMLElement, was: Place): { there: string; here: string } {
  const now = piece.getBoundingClientRect()
  const style = getComputedStyle(piece)
  const own = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform)
  const [ox = 0, oy = 0] = style.transformOrigin.split(' ').map(parseFloat)
  const [sx, sy] = [(was.width / now.width) * own.a, (was.height / now.height) * own.d]
  const x = was.left - (now.left - own.e - ox * (1 - own.a)) - ox * (1 - sx)
  const y = was.top - (now.top - own.f - oy * (1 - own.d)) - oy * (1 - sy)
  return { there: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`, here: style.transform === 'none' ? 'translate(0px, 0px) scale(1, 1)' : style.transform }
}

/** When the right half lets go of the row on Home, or of the S in the bar, as a part of the whole movement. */
const LETS_GO = 0.1

/**
 * Starts each piece where its twin was on the page before, and lets it go to its own place. On a computer the names stand
 * between the right half of the S and the bar, and nothing goes over them: leaving, it goes out where it is and comes
 * along behind the left half; arriving, it sets off with the left half, goes out, and comes in from the other side as the
 * left half's mirror image. `right` is how much of it was in sight.
 */
function fly(from: Map<string, DOMRect>, way: Way, { round, still, right }: { round: boolean; still: boolean; right: number }): Animation[] {
  const pieces = flying()
  // Read before the first of them is moved.
  const places = new Map([...pieces].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  return [...pieces].flatMap(([name, piece]) => {
    const was = from.get(name)
    const now = places.get(name)!
    if (!was?.width || !now.width) return []
    if (still && name.endsWith(' home')) {
      const transform = way === 'into' ? standAt(piece, was).there : standAt(piece, now).here
      return piece.animate([{ transform }, { transform }], OWN)
    }
    const leftName = name.replace(' right ', ' left ')
    const left = { was: from.get(leftName), now: places.get(leftName) }
    if (!round || piece.dataset.half !== 'right' || !left.was?.width || !left.now?.width) {
      const { there, here } = standAt(piece, was)
      return piece.animate([{ transform: there }, { transform: here }], OWN)
    }
    const size = left.was.width / left.now.width
    const box = { top: left.was.top + (now.top - left.now.top) * size, width: now.width * size, height: now.height * size }
    if (way === 'home') {
      const { there, here } = standAt(piece, { ...box, left: now.right + left.now.left - left.was.left - box.width })
      const beside = {
        left: left.now.left + (was.left - left.was.left) / size,
        top: left.now.top + (was.top - left.was.top) / size,
        width: was.width / size,
        height: was.height / size,
      }
      const along = [{ transform: standAt(piece, was).there }, { transform: standAt(piece, beside).there }]
      return [
        piece.animate([{ transform: there }, { transform: here }], OWN),
        piece.animate(along, { ...OWN, iterations: LETS_GO }),
        piece.animate([{ opacity: right }, { opacity: 0, offset: LETS_GO }, { opacity: 0, offset: 0.14 }, { opacity: 1, offset: 0.32 }, { opacity: 1 }], TRAVEL_MS),
      ]
    }
    const { there, here } = standAt(piece, { ...box, left: left.was.left + (now.left - left.now.left) * size })
    const stood = standAt(piece, was).there
    return [
      piece.animate([{ transform: stood }, { transform: stood, offset: LETS_GO }, { transform: there, offset: LETS_GO, easing: TRAVEL_EASE }, { transform: here }], TRAVEL_MS),
      piece.animate([{ opacity: right }, { opacity: 0, offset: LETS_GO }, { opacity: 0, offset: 0.14 }, { opacity: 1, offset: 0.32 }, { opacity: 1 }], TRAVEL_MS),
    ]
  })
}

const opacity = (el: HTMLElement | null) => (el ? Number(getComputedStyle(el).opacity) : 0)
const top = (el: HTMLElement | null) => el?.getBoundingClientRect().top

/** The words of what is left are gone before the words of what comes are seen, so two pages are never read at once. */
const LEAVES = { duration: 110, easing: 'ease-out', fill: 'both' } as const
const COMES = { duration: 200, delay: 110, easing: 'ease-out', fill: 'both' } as const
/** In a hand the page is all there is to see, so one comes in over the other and the window is never empty. */
const ARRIVES = { duration: 180, easing: 'ease-out', fill: 'both' } as const
const STAYS = { duration: 140, delay: 50, easing: 'ease-in', fill: 'both' } as const

/** What stands on the grounds, faded in or out. */
const fade = (what: readonly (string | false)[], to: 0 | 1) =>
  what.flatMap(selector => (selector ? [...document.querySelectorAll<HTMLElement>(selector)] : [])).map(el => el.animate([{ opacity: 1 - to }, { opacity: to }], to ? COMES : LEAVES))

/** How much of something is in sight. */
const sight = (el: HTMLElement | null) => (el && getComputedStyle(el).visibility === 'visible' ? opacity(el) : 0)

/**
 * The corner belongs to the S or to the name, and the arrow makes room for the S beside it. What leaves starts from what
 * was in sight of it; what comes waits until the halves have passed. `named`: Home says its name there and has no arrow.
 */
function corner(way: Way, seen: { arrow: number; word: number; wordAt: string }, named: boolean, open: boolean): (Animation | undefined)[] {
  const visibility = 'visible'
  const gone = { opacity: 0, visibility } as const
  const aside = way === 'into'
    ? [{ ...gone, offset: 0.55 }, { opacity: 1, visibility, offset: 0.9 }, { opacity: 1, visibility }]
    : named ? [gone] : [{ ...gone, offset: 0.3 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }]
  const word = named ? at('.sx-shell-word') : null
  const from = { opacity: seen.word, visibility, transform: seen.wordAt } as const
  return [
    at('.sx-shell-start > .sx-back')?.animate([{ opacity: seen.arrow, visibility }, { ...gone, offset: way === 'home' && named ? 0.04 : 0.08 }, ...aside], TRAVEL_MS),
    way === 'into' && seen.word > 0 ? word?.animate([from, { ...from, opacity: 0 }], { duration: 80, easing: 'ease-out' }) : undefined,
    way === 'home' && open
      ? word?.animate([{ opacity: seen.word }, { opacity: 1 }], { duration: 180, delay: seen.word > 0 ? 0 : 100, easing: 'ease-out', fill: 'backwards' })
      : undefined,
  ]
}

/**
 * In a hand the Library's tools stand on the same ground as the names on Home. That ground stays where it is and is laid
 * over the tools while what stands on it changes.
 */
const OVER_TOOLS = {
  into: [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.65 }, { opacity: 0 }],
  home: [{ opacity: 0 }, { opacity: 1, offset: 0.07 }, { opacity: 1 }],
}

/** The mark under the place that is left goes where it stood: Home has none. */
function leavingMark(was: DOMRect): Keyframe[] {
  const transform = `translateX(${was.left - (at('.sx-home .sx-places')?.getBoundingClientRect().left ?? 0)}px) scaleX(${was.width / 100})`
  return [{ opacity: 1, transform }, { opacity: 0, transform }]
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
    page.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })
    return
  }

  const bar = at('.sx-shell-bar')?.offsetHeight ?? 0
  const travelling = running.length > 0
  const seen = { page: travelling ? opacity(page) : 1, home: travelling ? opacity(at('.sx-home-scroll')) : 1 }
  const right = opacity(at('.sx-shell-bar [data-half="right"]') ?? at('.sx-home [data-half="right"]'))
  const word = at('.sx-shell-word')
  const start = { arrow: sight(at('.sx-shell-start > .sx-back')), word: sight(word), wordAt: word ? getComputedStyle(word).transform : 'none' }
  const closed = !at('.sx-home-stage[data-apart]')
  const pieces = new Map([...flying()].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  // Out of a closed S the grounds come from behind it, and what stands on them comes later, in its place.
  if (closed && way === 'into') pieces.delete(HOUSE)
  const mark = at('.sx-shell-bar .sx-place-mark')?.getBoundingClientRect()
  const stands = travelling ? top(at('.sx-ground')) : way === 'home' ? bar : closed ? undefined : top(at('.sx-home-ground'))

  for (const animation of running) animation.cancel()
  if (way === 'home') keepUnder()
  root.dataset.travel = way
  flushSync(show)

  const inHand = window.innerWidth < 900
  const onTools = window.innerWidth < 640 && pathOf(way === 'into' ? to : from) === '/library' && !(closed && way === 'into')
  const [comes, leaves] = inHand ? [ARRIVES, STAYS] : [COMES, LEAVES]
  const ground = at('.sx-ground')
  const home = at('.sx-home-scroll')
  const goes = way === 'into' ? bar : at('.sx-home-stage[data-apart]') ? at('.sx-home-ground')?.offsetTop : undefined
  const place = (y = window.innerHeight) => ({ transform: `translateY(${Math.max(bar, y)}px)` })
  const move = ground?.animate([place(stands), place(goes)], { ...OWN, fill: 'both' })
  running = [
    move,
    page.animate([{ opacity: way === 'into' ? (travelling ? seen.page : 0) : seen.page }, { opacity: way === 'into' ? 1 : 0 }], way === 'into' ? comes : leaves),
    home?.animate([{ opacity: way === 'home' ? (travelling ? seen.home : 0) : seen.home }, { opacity: way === 'home' ? 1 : 0 }], way === 'home' ? comes : leaves),
    ...fade(way === 'into' ? ['.sx-shell-bar .sx-house', '.sx-shell-bar .sx-place-mark', closed && '.sx-shell-bar .sx-place'] : [inHand && '.sx-home .sx-place'], 1),
    ...fade(way === 'into' ? [inHand && '.sx-home .sx-place'] : ['.sx-home .sx-house'], 0),
    // The halves leave from over the ground at the start of the bar. By the time Home's own words come it is under the bar.
    way === 'home' && !inHand ? at('.sx-home')?.animate({ zIndex: ['201', '201'], pointerEvents: ['none', 'none'] }, COMES.delay) : undefined,
    ...corner(way, start, !inHand, Boolean(at('.sx-home-stage[data-apart]'))),
    ...(onTools ? [at(`${way === 'into' ? '.sx-shell-bar' : '.sx-home'} .is-home > .sx-notch-ground`)?.animate(OVER_TOOLS[way], { duration: TRAVEL_MS, fill: 'both' })] : []),
    way === 'home' && mark?.width ? at('.sx-home .sx-place-mark')?.animate(leavingMark(mark), LEAVES) : undefined,
  ].filter(animation => animation !== undefined)
  running.push(...fly(pieces, way, { round: !inHand && !(closed && way === 'into'), still: onTools, right }))
  const id = ++travels
  const mine = running
  void Promise.allSettled(mine.map(animation => animation.finished)).then(() => {
    // Home can be opened or closed on the way, which is a movement of its own and ends by itself.
    if (running !== mine) return
    flushSync(letGo)
    if (id === travels) delete root.dataset.travel
    running = []
    for (const animation of mine) animation.cancel()
  })
}
