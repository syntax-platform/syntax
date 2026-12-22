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
/**
 * The halves of the S with their ground, the pieces of the grounds the places stand on and the house, by what each is. An
 * open Home that has its name in the corner has the S there too, which never moves: its halves are not the same S.
 */
function flying(named: boolean): Map<string, HTMLElement> {
  const halves = named ? '.sx-home-stage:not([data-apart]) [data-half]' : '[data-half]'
  const shown = document.querySelectorAll<HTMLElement>(`.sx-home[data-state="open"] :is(${halves}, [data-piece]), .sx-shell-bar :is(.sx-shell-mark [data-half], [data-piece]:not([data-piece="mark"]))`)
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

/** Starts each piece where its twin was on the page before, and lets it go to its own place. */
function fly(from: Map<string, DOMRect>, way: Way, named: boolean, still: boolean): Animation[] {
  const pieces = flying(named)
  // Read before the first of them is moved.
  const places = new Map([...pieces].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  return [...pieces].flatMap(([name, piece]) => {
    const was = from.get(name)
    const now = places.get(name)!
    if (!was?.width || !now.width) return []
    const { there, here } = standAt(piece, was)
    const [first, last] = still && name.endsWith(' home') ? (way === 'into' ? [there, there] : [here, here]) : [there, here]
    return piece.animate([{ transform: first }, { transform: last }], OWN)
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

/** What is seen of something just now: a movement that is turned round starts from there. */
function sight(el: HTMLElement) {
  const { visibility, opacity, transform } = getComputedStyle(el)
  return { opacity: visibility === 'visible' ? Number(opacity) : 0, transform: transform === 'none' ? 'translateX(0)' : transform }
}

const visibility = 'visible'
const UNSEEN = { opacity: 0, transform: 'translateX(0)' }

/** What stands in the corner and round the names, and only comes and goes: read before a move, played after it. */
const CORNER = { arrow: '.sx-shell-start > .sx-back', word: '.sx-shell-word', letters: '.sx-shell-word [data-letter]', halves: '.sx-home-mark [data-half]' } as const
const readCorner = () => Object.fromEntries(Object.entries(CORNER).map(([name, selector]) => [name, [...document.querySelectorAll<HTMLElement>(selector)].map(sight)])) as Record<keyof typeof CORNER, ReturnType<typeof sight>[]>

/** In a hand: the arrow makes room for the S, and is back once its halves have passed. */
function arrowInHand(way: Way, was: ReturnType<typeof sight>): Animation | undefined {
  const [hidden, back] = way === 'into' ? [0.55, 0.9] : [0.3, 0.6]
  return at(CORNER.arrow)?.animate([{ opacity: was.opacity, visibility }, { opacity: 0, offset: 0.08 }, { opacity: 0, offset: hidden }, { opacity: 1, offset: back }, { opacity: 1 }], TRAVEL_MS)
}

/**
 * On a computer the S never leaves the corner of an open Home. The other letters of the name go back behind it one after
 * the other and the arrow comes where they stood, or the other way round; the halves round the names go in and out with the
 * ground they stand on. A closed Home is only the S, which flies: then there is nothing but the arrow to see to.
 */
function corner(way: Way, was: ReturnType<typeof readCorner>, open: boolean): (Animation | undefined)[] {
  const into = way === 'into'
  const arrow = at(CORNER.arrow)
  const word = at(CORNER.word)
  const letters = [...document.querySelectorAll<HTMLElement>(CORNER.letters)]
  const halves = [...document.querySelectorAll<HTMLElement>(CORNER.halves)]
  const slot = at('.sx-home [data-slot="left"]')?.offsetWidth ?? 0
  const slid = was.word[0]?.transform
  return [
    // Home was still opening or closing, and its name on its way in or out.
    ...(into && slid && was.word[0]!.opacity > 0 ? [word, at('.sx-shell-mark')].map(el => el?.animate([{ transform: slid }, { transform: 'translateX(0)' }], OWN)) : []),
    arrow?.animate(
      into
        ? [{ opacity: was.arrow[0]!.opacity, transform: 'translateX(8px)' }, { opacity: 1, transform: 'translateX(0)' }]
        : [{ opacity: was.arrow[0]!.opacity, visibility }, { opacity: 0, visibility }],
      into ? { duration: 200, delay: open ? 130 : 280, easing: TRAVEL_EASE, fill: 'backwards' } : { duration: 60, easing: 'ease-out' },
    ),
    ...(!open ? [] : letters).map((letter, i) => {
      const { opacity, transform } = was.letters[i] ?? UNSEEN
      const inSight = opacity > 0
      const behind = { opacity: 0, visibility, transform: 'translateX(-9px)' }
      if (!into) return letter.animate([inSight ? { opacity, transform } : behind, { opacity: 1, transform: 'translateX(0)' }], { duration: 170, delay: inSight ? 0 : 60 + i * 22, easing: 'ease-out', fill: 'backwards' })
      return inSight ? letter.animate([{ opacity, visibility, transform }, behind], { duration: 90, delay: (letters.length - 1 - i) * 14, easing: 'ease-in', fill: 'backwards' }) : undefined
    }),
    ...(!open ? [] : halves).flatMap((half, i) => {
      const own = getComputedStyle(half).transform
      const behind = { opacity: 0, visibility, transform: `translateX(${half.dataset.half === 'left' ? slot : -slot}px) ${own}` }
      const { opacity, transform } = was.halves[i] ?? UNSEEN
      if (into) return opacity > 0 ? half.animate([{ opacity, visibility, transform }, behind], { duration: 150, easing: 'ease-in' }) : undefined
      return [
        half.animate([{ opacity }, { opacity, offset: 0.08 }, { opacity: 1, offset: 0.3 }, { opacity: 1 }], TRAVEL_MS),
        half.animate([{ transform: opacity > 0 ? transform : behind.transform }, { transform: own }], OWN),
      ]
    }),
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
  const was = readCorner()
  const closed = !at('.sx-home-stage[data-apart]')
  // Where the row of places is at the top, Home says its name in the corner.
  const inHand = window.innerWidth < 900
  const pieces = new Map([...flying(!inHand)].map(([name, piece]) => [name, piece.getBoundingClientRect()]))
  // Out of a closed S the grounds come from behind it, and what stands on them comes later, in its place.
  if (closed && way === 'into') pieces.delete(HOUSE)
  const mark = at('.sx-shell-bar .sx-place-mark')?.getBoundingClientRect()
  const stands = travelling ? top(at('.sx-ground')) : way === 'home' ? bar : closed ? undefined : top(at('.sx-home-ground'))

  for (const animation of running) animation.cancel()
  if (way === 'home') keepUnder()
  root.dataset.travel = way
  flushSync(show)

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
    ...(inHand ? [was.arrow[0] && arrowInHand(way, was.arrow[0])] : corner(way, was, way === 'into' ? !closed : Boolean(at('.sx-home-stage[data-apart]')))),
    ...(onTools ? [at(`${way === 'into' ? '.sx-shell-bar' : '.sx-home'} .is-home > .sx-notch-ground`)?.animate(OVER_TOOLS[way], { duration: TRAVEL_MS, fill: 'both' })] : []),
    way === 'home' && mark?.width ? at('.sx-home .sx-place-mark')?.animate(leavingMark(mark), LEAVES) : undefined,
  ].filter(animation => animation !== undefined)
  running.push(...fly(pieces, way, !inHand, onTools))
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
