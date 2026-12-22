import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { flyInHand, handAt, handAtRest, type Hand, type HandMoment } from './inHand'
import { atRest, fly, momentAt, type Body, type Course, type Flight } from './flight'

/**
 * Shows the two halves of the S on their way (flight.ts) between an open Home, where they hold the ends of the row, and a
 * page, where they are the S in the corner. The right one swings to the left one under the names, so you never lose sight
 * of either, and the S sweeps cleanly to the corner while Syntax clears ahead of its leading edge (never overlapping and
 * never showing two S's side by side).
 *
 * In a hand the row and the corner are at the two ends of the window, so nothing goes between them: the halves go into the
 * ends of the row, and in the corner two others come out of the arrow and lock cleanly there.
 *
 * Static geometry is cached on mount/resize (measure()) so presses avoid forced layout passes and hand pure transform and
 * opacity WAAPI animations straight to the compositor.
 */

const DRAWN = 76
const BOX = 38
/** The middle of each hook in that box, and how tall it is. */
const HOOK = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 }, high: 23 } as const
/** Half-width of the S (ink + edge) in SVG units from its center. */
const HALF_EXTENT = 18.5
/** How far below its line the right half swings, and the S dips on its way to the corner. */
const SWINGS = 1.15
const DIPS = 8
/** A name lifts this much as the half passes underneath it. */
const LIFTS = 3.5
/** Again within this time, and it takes its short hurry path. */
const AGAIN_MS = 900

const SIDES = ['left', 'right'] as const
type Side = (typeof SIDES)[number]
type Play = (el: Element | null | undefined, frame: (body: Body) => Keyframe) => void

const clamp = (at: number) => Math.max(0, Math.min(1, at))
const mix = (from: number, to: number, at: number) => from + (to - from) * at
const px = (at: number) => `${at.toFixed(2)}px`

const stand = (x: number, y: number, unit: number, tilt: number, flat: number) =>
  `translate(${px(x)}, ${px(y)}) rotate(${tilt.toFixed(2)}deg) scale(${((BOX * unit * (1 - flat)) / DRAWN).toFixed(4)}, ${((BOX * unit * (1 + flat * 0.6)) / DRAWN).toFixed(4)}) translate(${-DRAWN / 2}px, ${-DRAWN / 2}px)`

const middle = (box: DOMRect) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 })

interface CachedGeometry {
  base: DOMRect
  s: { x: number; y: number }
  slots: Record<Side, DOMRect>
  course: Course
  hand: boolean
  lockY: number
  placeWordBoxes: Array<{ el: Element; box: DOMRect }>
  word: HTMLElement | null
  wordWindow: HTMLElement | null
  wordSvg: Element | null
  letters: DOMRect | null
  ground: HTMLElement | null
  arrow: HTMLElement | null
  house: HTMLElement | null
  endFrames: Record<Side, HTMLElement | null>
  room: number
  shellPad: number
}

export interface Halves {
  to: (q: 0 | 1, at?: 'once') => number
  measure: () => void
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
  let landedAt = -Infinity
  let cache: CachedGeometry | null = null

  const clear = () => {
    for (const move of moves) move.cancel()
    moves = []
    flight = handFlight = null
  }

  const land = (mine?: Animation[]) => {
    if (mine && moves !== mine) return
    clear()
    landedAt = performance.now()
    for (const el of [row, layer, start()]) if (el) delete el.dataset.flying
  }

  /** Reads static geometry once (called from Row's ResizeObserver or lazily if not yet measured). */
  const readGeometry = (corner: HTMLElement): CachedGeometry | null => {
    const mark = corner.querySelector<HTMLElement>('.sx-shell-mark')
    const leftSlotEl = row.querySelector('[data-slot="left"]')
    const rightSlotEl = row.querySelector('[data-slot="right"]')
    const placeEl = row.querySelector('.sx-place')
    if (!mark || !leftSlotEl || !rightSlotEl || !placeEl) return null

    const base = layer.getBoundingClientRect()
    const markBox = mark.getBoundingClientRect()
    const s = middle(markBox)
    const slots: Record<Side, DOMRect> = {
      left: leftSlotEl.getBoundingClientRect(),
      right: rightSlotEl.getBoundingClientRect(),
    }
    if (!slots.left.height) return null

    const unit = slots.left.height / HOOK.high
    const inRow = (side: Side) => slots[side].left + slots[side].width / 2 - base.left - (HOOK[side].x - BOX / 2) * unit
    const markStyle = getComputedStyle(mark)
    const cornerStyle = getComputedStyle(corner)
    const shellPad = parseFloat(cornerStyle.getPropertyValue('--sx-shell-pad')) || 24
    const small = (parseFloat(markStyle.getPropertyValue('--mark-size')) || 34) / BOX
    const course: Course = { left: inRow('left'), right: inRow('right'), unit, corner: s.x - base.left, small }

    const word = corner.querySelector<HTMLElement>('.sx-shell-word')
    const wordWindow = word?.querySelector<HTMLElement>('.sx-word-window') ?? null
    const wordSvg = word && word.offsetWidth ? word.querySelector('.sx-word') : null
    const letters = wordSvg ? wordSvg.getBoundingClientRect() : null
    const hand = Math.abs(slots.left.top - s.y) > 100
    const lockY = middle(placeEl.getBoundingClientRect()).y - base.top
    const placeWordBoxes = [...row.querySelectorAll('.sx-place-word')].map(el => ({ el, box: el.getBoundingClientRect() }))
    const arrow = corner.querySelector<HTMLElement>('.sx-back-button')
    const arrowMarginLeft = arrow ? parseFloat(getComputedStyle(arrow).marginLeft) || 0 : 0
    const room = (mark.offsetWidth || 44) + arrowMarginLeft
    const endFrames: Record<Side, HTMLElement | null> = {
      left: layer.querySelector<HTMLElement>('[data-end="left"]'),
      right: layer.querySelector<HTMLElement>('[data-end="right"]'),
    }

    return {
      base,
      s,
      slots,
      course,
      hand,
      lockY,
      placeWordBoxes,
      word,
      wordWindow,
      wordSvg,
      letters,
      ground: corner.querySelector<HTMLElement>('.sx-start-ground'),
      arrow,
      house: row.querySelector<HTMLElement>('.sx-house'),
      endFrames,
      room,
      shellPad,
    }
  }

  const positionEndFrames = (geo: CachedGeometry) => {
    for (const side of SIDES) {
      const frame = geo.endFrames[side]
      if (!frame) continue
      const slot = geo.slots[side]
      const left = slot.left - geo.base.left
      frame.style.left = px(side === 'left' ? left - 30 : left)
      frame.style.width = px(slot.width + 30)
    }
  }

  const currentSeconds = () => {
    const raw = moves[0]?.currentTime
    return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, raw / 1000) : 0
  }

  const leave = (to: 0 | 1, corner: HTMLElement): number => {
    const toPage = to === 1
    const time = currentSeconds()
    const body = flight && momentAt(flight, time)
    const held = handFlight && handAt(handFlight, time)
    const hurry = performance.now() - landedAt < AGAIN_MS
    // Read before clearing so mid-flight phone reversals know whether the back arrow was beside the S.
    const besideNow = !toPage && Boolean(held ? held.arrow.at > 20 : corner.dataset.place === undefined && cache?.arrow)
    clear()

    // Use cached geometry when available so presses avoid a full-page style+layout pass.
    const geo = cache ?? readGeometry(corner)
    if (!geo) return 0
    cache = geo

    // Always read only the inline custom properties (no style recalc) for open/page ground widths.
    const openEdge = geo.hand ? 2 * geo.shellPad + 34 : parseFloat(corner.style.getPropertyValue('--word-wide')) || 150
    const pageEdge = corner.dataset.place !== undefined ? 2 * geo.shellPad + 34 : parseFloat(corner.style.getPropertyValue('--start-wide')) || 0

    if (geo.hand) positionEndFrames(geo)
    for (const el of [row, layer, corner]) el.dataset.flying = ''

    const myMoves: Animation[] = []
    moves = myMoves

    if (geo.hand) {
      return inHand(toPage, corner, geo, held, besideNow, myMoves)
    }

    const c = geo.course
    const flown = (flight = fly(body, c, toPage, hurry && !body))
    const long = flown.moments.at(-1)!.time * 1000
    const play: Play = (el, frame) => {
      if (!el) return
      myMoves.push(el.animate(flown.moments.map(moment => ({ ...frame(moment.body), offset: (moment.time * 1000) / long })), { duration: long, fill: 'both' }))
    }

    const { base, slots, s, lockY } = geo
    const rowY = slots.left.top + slots.left.height / 2 - base.top - (HOOK.left.y - BOX / 2) * c.unit
    const lowY = slots.right.top + slots.right.height / 2 - base.top - (HOOK.right.y - BOX / 2) * c.unit
    const cornerY = s.y - base.top
    const swing = slots.right.height * SWINGS
    const apart = (b: Body) => (b.one ? 0 : clamp((b.right.at - b.left.at) / Math.max(1, c.right - c.left)))
    const leftY = (b: Body) => {
      const way = clamp((c.left - b.left.at) / Math.max(1, c.left - c.corner))
      const makesRoom = clamp(apart(b) * 1.5)
      return mix(mix(lockY, cornerY, way), rowY, makesRoom * makesRoom * (3 - 2 * makesRoom)) + DIPS * 4 * way * (1 - way)
    }
    const rightY = (b: Body) => {
      const way = apart(b)
      return b.one ? leftY(b) : mix(leftY(b), lowY, way) + swing * 2.14 * (way * (1 - way)) ** 0.55
    }

    for (const el of parts('left')) play(el, b => ({ transform: stand(b.left.at, leftY(b), b.unit.at, b.leftTilt.at, b.flat.at) }))
    for (const el of parts('right')) play(el, b => ({ transform: stand(b.right.at, rightY(b), b.unit.at, b.rightTilt.at, b.flat.at) }))

    // The house emerges cleanly once the S has left for the corner.
    if (toPage) {
      play(geo.house, b => {
        const left = b.one ? clamp((c.left - b.left.at - 50) / 140) : 0
        return { transform: `scale(${(0.55 + 0.45 * left).toFixed(3)})`, opacity: left }
      })
    }

    for (const { el: name, box } of geo.placeWordBoxes) {
      const x = box.left + box.width / 2 - base.left
      const wide = box.width / 2 + 22
      play(name, b => {
        const by = b.one ? 0 : Math.max(0, 1 - ((b.right.at - x) / wide) ** 2)
        return { transform: `translateY(${px(-LIFTS * by * by)})` }
      })
    }

    if (geo.letters && geo.word && geo.wordWindow && geo.wordSvg) {
      // Clear Syntax smoothly ahead of the moving S's leading edge so no letter ever collides with it and two S's never
      // stand side by side (in either direction).
      const lead = (b: Body) => b.left.at - HALF_EXTENT * b.unit.at
      const last = geo.letters.right - base.left
      const fadeEnd = last + 18
      const fadeStart = last + 135
      const shown = (b: Body) => clamp((lead(b) - fadeEnd) / Math.max(1, fadeStart - fadeEnd))
      const glide = (b: Body) => (1 - shown(b)) * -14
      play(geo.wordWindow, b => ({ transform: `translateX(${px(glide(b))})`, opacity: shown(b) }))
      play(geo.wordSvg, () => ({ transform: 'none' }))
      const still = HALF_EXTENT * c.small
      play(geo.ground, b => ({
        transform: `translateX(${px(mix(pageEdge, openEdge, clamp((lead(b) - (c.corner - still)) / Math.max(1, fadeStart - (c.corner - still)))))}) scaleY(${(1 + b.dent.at / 56).toFixed(4)})`,
      }))
    } else if (geo.ground) {
      play(geo.ground, b => ({
        transform: `translateX(${px(pageEdge)}) scaleY(${(1 + b.dent.at / 56).toFixed(4)})`,
      }))
    }

    if (myMoves.length) myMoves[0]!.onfinish = () => land(myMoves)
    else land(myMoves)
    return flown.leaves * 1000
  }

  const inHand = (
    toPage: boolean,
    corner: HTMLElement,
    geo: CachedGeometry,
    from: Hand | null,
    besideNow: boolean,
    myMoves: Animation[],
  ): number => {
    const c = geo.course
    const beside = Boolean(geo.arrow && (toPage ? !corner.dataset.place : besideNow))
    const film = (handFlight = flyInHand(from, toPage, beside ? geo.room : null))
    const long = film.at(-1)!.time * 1000
    const play = (el: Element | null | undefined, frame: (moment: Hand) => Keyframe) => {
      if (el) myMoves.push(el.animate(film.map(moment => ({ ...frame(moment.hand), offset: (moment.time * 1000) / long })), { duration: long, fill: 'both' }))
    }
    const x = geo.s.x - geo.base.left
    const y = geo.s.y - geo.base.top
    for (const side of SIDES) {
      const way = side === 'left' ? -1 : 1
      for (const el of parts(side)) {
        play(el, m => ({ transform: stand(x + way * m.gap.at, y, c.small, 0, m.flat.at), visibility: m.open ? 'visible' : 'hidden' }))
      }
      const frame = geo.endFrames[side]
      if (!frame) continue
      const slot = geo.slots[side]
      const origin = side === 'left' ? slot.left - geo.base.left - 30 : slot.left - geo.base.left
      const rest = c[side] - origin
      const high = slot.top + slot.height / 2 - geo.base.top - (HOOK[side].y - BOX / 2) * c.unit
      for (const el of frame.children) {
        play(el, m => ({ transform: stand(rest - way * m.inside.at * (slot.width + 10), high, c.unit, 0, 0), visibility: m.inside.at > 0.97 ? 'hidden' : 'visible' }))
      }
    }
    play(geo.arrow, m => ({ transform: `translateX(${px(m.arrow.at - geo.room)})`, opacity: 1, visibility: m.open && !beside ? 'hidden' : 'visible' }))
    if (myMoves.length) myMoves[0]!.onfinish = () => land(myMoves)
    else land(myMoves)
    return (film.find(moment => moment.hand.open === toPage)?.time ?? 0) * 1000
  }

  return {
    measure: () => {
      if (row.dataset.at === 'closed' || row.dataset.flying !== undefined) {
        if (row.dataset.at === 'closed') cache = null
        return
      }
      const corner = start()
      if (!corner) return
      const next = readGeometry(corner)
      if (next) cache = next
    },
    to: (to, at) => {
      const corner = start()
      if (at === 'once' || !corner || prefersReducedMotion() || document.hidden || typeof layer.animate !== 'function') {
        target = to
        cache = null
        land()
        return 0
      }
      if (to === target) return 0
      target = to
      return leave(to, corner)
    },
    stop: () => land(),
  }
}
