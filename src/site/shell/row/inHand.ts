import { going, isStill, LIGHT, pull, SOLID, type Going, type Spring } from '../../ui/motion/springs'

/**
 * The S in a hand (halves.ts), where the row is at the bottom of the window and the corner at its top. The halves of the row
 * let go and are drawn in behind it, and in the corner the arrow opens into two others, which run at each other and lock
 * with the same crisp hit as on a computer (~400 ms total). Home: the S squeezes, springs open into the arrow, and the row
 * has its halves again.
 */
export interface Hand {
  /** How far each half is from its place in the S, in the corner. */
  gap: Going
  flat: Going
  /** How far the halves of the row are in behind it, from 0 to 1. */
  inside: Going
  /** The arrow, from where it is on an open Home. */
  arrow: Going
  /** The halves are there, and not the arrow. */
  open: boolean
}
export interface HandMoment { time: number; hand: Hand }

const OPENS = 14
const DRAWS_BACK = 0.055
const STEP = 1 / 240
const PICTURE = 1 / 60
const RETURN_INSIDE: Spring = { pull: 26, grip: 0.84 }

/** `beside` is where the arrow stands on a page further in, or null where there is none. */
export const handAtRest = (page: boolean, beside: number | null): Hand => ({
  gap: going(page ? 0 : OPENS),
  flat: going(0),
  inside: going(page ? 1 : 0),
  arrow: going(page ? (beside ?? -12) : 0),
  open: page,
})

const copy = (hand: Hand): Hand => ({ gap: { ...hand.gap }, flat: { ...hand.flat }, inside: { ...hand.inside }, arrow: { ...hand.arrow }, open: hand.open })

const restCache = new Map<string, HandMoment[]>()

export function flyInHand(start: Hand | null, toPage: boolean, beside: number | null): HandMoment[] {
  if (!start) {
    const key = `${toPage ? 1 : 0}:${beside === null ? 'n' : Math.round(beside)}`
    const hit = restCache.get(key)
    if (hit) return hit
    const built = computeHandFlight(handAtRest(!toPage, beside), toPage, beside)
    if (restCache.size > 8) restCache.clear()
    restCache.set(key, built)
    return built
  }
  return computeHandFlight(start, toPage, beside)
}

function computeHandFlight(start: Hand, toPage: boolean, beside: number | null): HandMoment[] {
  const hand = copy(start)
  const { gap, flat, inside, arrow } = hand
  const film: HandMoment[] = [{ time: 0, hand: copy(hand) }]
  const waits = start.open === toPage || Math.abs(inside.speed) > 0.2 ? 0 : DRAWS_BACK
  let hit = toPage && start.open && gap.at < 0.5
  let next = PICTURE
  const swap = (time: number, put: () => void) => {
    film.push({ time, hand: copy(hand) })
    put()
    film.push({ time, hand: copy(hand) })
  }
  for (let time = STEP; time < 0.72; time += STEP) {
    if (toPage) {
      pull(inside, time < waits ? -0.08 : 1.05, SOLID, STEP)
      if (!hand.open) {
        pull(arrow, beside === null ? -14 : 16, SOLID, STEP)
        if (time >= waits) swap(time, () => {
          hand.open = true
          gap.at = OPENS
          if (beside !== null) arrow.at = beside - 8
        })
      } else if (beside !== null) pull(arrow, beside, SOLID, STEP)
      if (hand.open && !hit) {
        gap.speed -= 1750 * STEP
        gap.at += gap.speed * STEP
        if (gap.at <= 0) {
          hit = true
          gap.at = 0
          gap.speed = 0
          flat.speed += 5.0
          film.push({ time, hand: copy(hand) })
        }
      } else if (hit) pull(gap, 0, LIGHT, STEP)
    } else {
      if (time < waits) flat.speed += 95 * STEP
      else pull(gap, OPENS + 6, SOLID, STEP)
      if (hand.open && gap.at > OPENS) swap(time, () => {
        hand.open = false
        arrow.at = beside === null ? -12 : 14
        arrow.speed = 0
      })
      if (!hand.open) pull(arrow, 0, SOLID, STEP)
      else if (beside !== null) pull(arrow, beside - 14, SOLID, STEP)
      if (time > waits + 0.03) pull(inside, 0, RETURN_INSIDE, STEP)
    }
    pull(flat, 0, LIGHT, STEP)
    if (time < next) continue
    next += PICTURE
    film.push({ time, hand: copy(hand) })
    const settled = toPage ? hit && inside.at >= 0.99 && (beside === null || isStill(arrow, beside, 0.15)) : !hand.open && isStill(arrow, 0, 0.15) && isStill(inside, 0, 0.005)
    if (settled && isStill(flat, 0, 0.005)) break
  }
  film.push({ time: film.at(-1)!.time + PICTURE, hand: handAtRest(toPage, beside) })
  return film
}

export function handAt(film: HandMoment[], time: number): Hand {
  const i = film.findIndex(moment => moment.time > time)
  if (i <= 0) return copy(film.at(i)!.hand)
  const [a, b] = [film[i - 1]!, film[i]!]
  const k = Math.max(0, Math.min(1, (time - a.time) / Math.max(1e-6, b.time - a.time)))
  const hand = copy(a.hand)
  if (a.hand.open !== b.hand.open) return hand
  for (const key of ['gap', 'flat', 'inside', 'arrow'] as const) {
    hand[key].at += (b.hand[key].at - a.hand[key].at) * k
    hand[key].speed += (b.hand[key].speed - a.hand[key].speed) * k
  }
  return hand
}
