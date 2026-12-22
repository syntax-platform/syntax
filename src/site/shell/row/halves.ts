import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { flyInHand, handAt, handAtRest, type Hand, type HandMoment } from './inHand'
import { atRest, fly, momentAt, type Body, type Course, type Flight } from './flight'

/**
 * Shows the two halves of the S on their way (flight.ts) between an open Home, where they hold the ends of the row, and a
 * page, where they are the S in the corner. The right one swings to the left one under the names, so you never lose sight
 * of either, and the S goes to the corner over the name of Syntax, which is there up to where the S is. The names, the
 * grounds and the house only answer to where the halves are.
 *
 * In a hand the row and the corner are at the two ends of the window, so nothing goes between them: the halves go into the
 * ends of the row, and in the corner two others come out of the arrow and hit each other there.
 *
 * It is all worked out at the start and handed to the browser as transforms.
 */

/** The box a half is drawn in (row.css), and that box in the S's own units. */
const DRAWN = 76
const BOX = 38
/** The middle of each hook in that box, and how tall it is. */
const HOOK = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 }, high: 23 } as const
/** How far below its line the right half swings, and the S on its way to the corner. */
const SWINGS = 1.2
const DIPS = 9
/** A name lifts this much as the half goes by under it. */
const LIFTS = 3.5
/** Again within this time, and it is in a hurry. */
const AGAIN_MS = 900

const SIDES = ['left', 'right'] as const
type Side = (typeof SIDES)[number]
type Play = (el: Element | null | undefined, frame: (body: Body) => Keyframe) => void

const clamp = (at: number) => Math.max(0, Math.min(1, at))
const mix = (from: number, to: number, at: number) => from + (to - from) * at
const px = (at: number) => `${at.toFixed(2)}px`

/** A half where its S is: how large, how tilted and how flat it is just now. */
const stand = (x: number, y: number, unit: number, tilt: number, flat: number) =>
  `translate(${px(x)}, ${px(y)}) rotate(${tilt.toFixed(2)}deg) scale(${((BOX * unit * (1 - flat)) / DRAWN).toFixed(4)}, ${((BOX * unit * (1 + flat * 0.6)) / DRAWN).toFixed(4)}) translate(${-DRAWN / 2}px, ${-DRAWN / 2}px)`

const middle = (el: Element) => {
  const box = el.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

export interface Halves {
  to: (q: 0 | 1, at?: 'once') => number
  stop: () => void
}

/** `layer` holds the halves while they are on their way; before and after, the row's own S and the corner's are there. */
export function makeHalves(row: HTMLElement, layer: HTMLElement): Halves {
  const start = () => row.closest('.sx-shell')?.querySelector<HTMLElement>('.sx-shell-start')
  const parts = (side: Side) => layer.querySelectorAll<HTMLElement>(`:scope > [data-side="${side}"]`)
  let moves: Animation[] = []
  let target = 0
  let flight: Flight | null = null
  let handFlight: HandMoment[] | null = null
  let course: Course | null = null
  let landedAt = -Infinity

  const clear = () => {
    for (const move of moves) move.cancel()
    moves = []
    flight = handFlight = null
  }
  const land = () => {
    clear()
    landedAt = performance.now()
    for (const el of [row, layer, start()]) if (el) delete el.dataset.flying
  }

  const leave = (to: 0 | 1, corner: HTMLElement): number => {
    const toPage = to === 1
    const time = Number(moves[0]?.currentTime ?? 0) / 1000
    const body = flight && momentAt(flight, time)
    const held = handFlight && handAt(handFlight, time)
    const arrowNow = corner.querySelector('.sx-back-button')
    const besideNow = !toPage && Boolean(arrowNow && (held ? held.arrow.at > 20 : getComputedStyle(arrowNow).opacity !== '0'))
    const hurry = performance.now() - landedAt < AGAIN_MS
    clear()

    // Read all layout and style values before writing `data-flying` so the press causes no extra style pass.
    const ground = corner.querySelector<HTMLElement>('.sx-start-ground')
    const base = layer.getBoundingClientRect()
    const mark = corner.querySelector<HTMLElement>('.sx-shell-mark')!
    const markStyle = getComputedStyle(mark)
    const s = middle(mark)
    const slot = (side: Side) => row.querySelector(`[data-slot="${side}"]`)!.getBoundingClientRect()
    const slots = { left: slot('left'), right: slot('right') }
    const unit = slots.left.height / HOOK.high
    const inRow = (side: Side) => slots[side].left + slots[side].width / 2 - base.left - (HOOK[side].x - BOX / 2) * unit
    course = { left: inRow('left'), right: inRow('right'), unit, corner: s.x - base.left, small: parseFloat(markStyle.getPropertyValue('--mark-size')) / BOX }
    const word = corner.querySelector<HTMLElement>('.sx-shell-word')
    const wordSvg = word?.offsetWidth ? word.querySelector('.sx-word') : null
    const letters = wordSvg ? wordSvg.getBoundingClientRect() : null
    const hand = Math.abs(slots.left.top - s.y) > 100
    const lockY = middle(row.querySelector('.sx-place')!).y - base.top
    const placeWordBoxes = [...row.querySelectorAll('.sx-place-word')].map(el => ({ el, box: el.getBoundingClientRect() }))
    const arrow = corner.querySelector<HTMLElement>('.sx-back-button')
    const markWidth = mark.offsetWidth
    const arrowMarginLeft = arrow ? parseFloat(getComputedStyle(arrow).marginLeft) || 0 : 0
    const cornerStyle = getComputedStyle(corner)
    const shellPad = parseFloat(cornerStyle.getPropertyValue('--sx-shell-pad')) || 24
    const openEdge = hand ? 2 * shellPad + 34 : parseFloat(corner.style.getPropertyValue('--word-wide')) || 150
    const pageEdge = corner.dataset.place !== undefined ? 2 * shellPad + 34 : parseFloat(corner.style.getPropertyValue('--start-wide')) || 0
    const [open, page] = [openEdge, pageEdge]

    for (const el of [row, layer, corner]) el.dataset.flying = ''
    if (hand) return inHand(toPage, corner, slots, base, s, held, besideNow, arrow, markWidth + arrowMarginLeft)

    const from = body ?? atRest(course, !toPage)
    // It was turned round after it had been measured again: it goes on from the same place in the row.
    const flown = (flight = fly(from, course, toPage, hurry && !body))
    const long = flown.moments.at(-1)!.time * 1000
    const play: Play = (el, frame) => {
      if (!el) return
      moves.push(el.animate(flown.moments.map(moment => ({ ...frame(moment.body), offset: (moment.time * 1000) / long })), { duration: long, fill: 'both' }))
    }

    const c = course
    const rowY = slots.left.top + slots.left.height / 2 - base.top - (HOOK.left.y - BOX / 2) * unit
    const lowY = slots.right.top + slots.right.height / 2 - base.top - (HOOK.right.y - BOX / 2) * unit
    const cornerY = s.y - base.top
    // The S stands in the middle of the bar. A half alone stands lower or higher in it, so as they near each other both give way.
    const swing = slots.right.height * SWINGS
    // It drops out of its place and comes up into the other from below, like a latch.
    const apart = (b: Body) => (b.one ? 0 : clamp((b.right.at - b.left.at) / (c.right - c.left)))
    const leftY = (b: Body) => {
      const way = clamp((c.left - b.left.at) / (c.left - c.corner))
      const makesRoom = clamp(apart(b) * 1.5)
      return mix(mix(lockY, cornerY, way), rowY, makesRoom * makesRoom * (3 - 2 * makesRoom)) + DIPS * 4 * way * (1 - way)
    }
    const rightY = (b: Body) => {
      const way = apart(b)
      return b.one ? leftY(b) : mix(leftY(b), lowY, way) + swing * 2.14 * (way * (1 - way)) ** 0.55
    }
    for (const el of parts('left')) play(el, b => ({ transform: stand(b.left.at, leftY(b), b.unit.at, b.leftTilt.at, b.flat.at) }))
    for (const el of parts('right')) play(el, b => ({ transform: stand(b.right.at, rightY(b), b.unit.at, b.rightTilt.at, b.flat.at) }))

    // The house is made of the place the S stood in, once it has left.
    if (toPage) play(row.querySelector('.sx-house'), b => {
      const left = b.one ? clamp((c.left - b.left.at - 60) / 150) : 0
      return { transform: `scale(${(0.5 + 0.5 * left).toFixed(3)})`, opacity: left }
    })
    for (const { el: name, box } of placeWordBoxes) {
      const [x, wide] = [box.left + box.width / 2 - base.left, box.width / 2 + 22]
      play(name, b => {
        const by = b.one ? 0 : Math.max(0, 1 - ((b.right.at - x) / wide) ** 2)
        return { transform: `translateY(${px(-LIFTS * by * by)})` }
      })
    }
    if (letters && word) {
      // The name is there up to the first of the S, which hides where it ends. Its own S fades out before the landing S
      // reaches it so the two never stand side by side.
      const nose = (b: Body) => b.left.at - 13.5 * b.unit.at
      const [first, last] = [letters.left - base.left, letters.right - base.left]
      // Letters tuck under the moving S, and Syntax's own S fades out before the big S sits next to it.
      const cut = (b: Body) => Math.min(0, Math.max(first - 2, b.left.at) - last)
      const shown = (b: Body) => clamp((nose(b) - (first + 26)) / 28)
      play(word.querySelector('.sx-word-window'), b => ({ transform: `translateX(${px(cut(b))})`, opacity: shown(b) }))
      play(word.querySelector('.sx-word'), b => ({ transform: `translateX(${px(-cut(b))})` }))
      const still = 13.5 * c.small
      play(ground, b => ({
        transform: `translateX(${px(mix(page, open, clamp((nose(b) - (c.corner - still)) / (last - (c.corner - still)))))}) scaleY(${(1 + b.dent.at / 56).toFixed(4)})`,
      }))
    }
    moves[0]!.onfinish = land
    return flown.leaves * 1000
  }

  /** In a hand. The halves of the row go into its ends, and in the corner the arrow opens into two others that hit. */
  const inHand = (
    toPage: boolean,
    corner: HTMLElement,
    slots: Record<Side, DOMRect>,
    base: DOMRect,
    s: { x: number; y: number },
    from: Hand | null,
    besideNow: boolean,
    arrow: HTMLElement | null,
    room: number,
  ): number => {
    const c = course!
    // On a page of the row it is not there; on one further in it stands beside the S.
    const beside = Boolean(arrow && (toPage ? !corner.dataset.place : besideNow))
    const film = (handFlight = flyInHand(from ?? handAtRest(!toPage, beside ? room : null), toPage, beside ? room : null))
    const long = film.at(-1)!.time * 1000
    const play = (el: Element | null | undefined, frame: (moment: Hand) => Keyframe) => {
      if (el) moves.push(el.animate(film.map(moment => ({ ...frame(moment.hand), offset: (moment.time * 1000) / long })), { duration: long, fill: 'both' }))
    }
    const [x, y] = [s.x - base.left, s.y - base.top]
    for (const side of SIDES) {
      const way = side === 'left' ? -1 : 1
      for (const el of parts(side)) play(el, m => ({ transform: stand(x + way * m.gap.at, y, c.small, 0, m.flat.at), visibility: m.open ? 'visible' : 'hidden' }))
      // The end of the row a half goes into is where its nearest name begins.
      const slot = slots[side]
      const frame = layer.querySelector<HTMLElement>(`[data-end="${side}"]`)!
      const [from, wide] = [slot.left - base.left, slot.width]
      frame.style.left = px(side === 'left' ? from - 30 : from)
      frame.style.width = px(wide + 30)
      const rest = c[side] - (side === 'left' ? from - 30 : from)
      const high = slot.top + slot.height / 2 - base.top - (HOOK[side].y - BOX / 2) * c.unit
      for (const el of frame.children) play(el, m => ({ transform: stand(rest - way * m.inside.at * (wide + 10), high, c.unit, 0, 0), visibility: m.inside.at > 0.97 ? 'hidden' : 'visible' }))
    }
    play(arrow, m => ({ transform: `translateX(${px(m.arrow.at - room)})`, opacity: 1, visibility: m.open && !beside ? 'hidden' : 'visible' }))
    moves[0]!.onfinish = land
    return film.find(moment => moment.hand.open === toPage)!.time * 1000
  }

  return {
    to: (to, at) => {
      const corner = start()
      if (at === 'once' || !corner || prefersReducedMotion() || document.hidden || typeof layer.animate !== 'function') {
        target = to
        land()
        return 0
      }
      if (to === target) return 0
      target = to
      return leave(to, corner)
    },
    stop: land,
  }
}
