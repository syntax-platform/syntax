import { prefersReducedMotion } from '../../core/theme/reducedMotion'

/**
 * The two halves of the S between an open Home, where they hold the ends of the row, and a page, where they are the S in
 * the corner. They slide there in their own shape and weight. The left one goes over the name of Syntax, which is there up
 * to where it is; the right one goes into the end of the row, out of sight behind it, and comes out after the left one, so
 * neither is ever over a name. In a hand the row and the corner are at the two ends of the window, so nothing goes between
 * them: the halves go into the ends of the row, and in the corner two others close.
 *
 * All of it is transforms in the browser's hands, on one clock, so it can be turned round at any moment.
 */
export const HALVES_MS = 300
const INTO = 'cubic-bezier(0.42, 0.1, 0.15, 1)'
/** The same curve for a clock that runs back. */
const HOME = 'cubic-bezier(0.85, 0, 0.58, 0.9)'
/** The box a half is drawn in (row.css), and that box in the S's own units. */
const DRAWN = 76
const BOX = 38
/** The middle of each hook in that box, and how tall it is. */
const HOOK = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 }, high: 23 } as const
/** The left half has arrived here, and the right one is still half its way off: together they would be a second S. */
const FIRST = 0.74
/** The right half is all the way in the end of the row here, and out from behind the house from here on. */
const IN = 0.24
const OUT = 0.42
/** In a hand the arrow gives its place to the S here, both on their way, so there is always one of them and never two. */
const GIVES = 0.26

type Side = 'left' | 'right'
/** Where the S is that a half is a part of: its middle, and how large it is. */
interface Stand { x: number; y: number; unit: number }

const stand = ({ x, y, unit }: Stand) => `translate(${x - (BOX / 2) * unit}px, ${y - (BOX / 2) * unit}px) scale(${(BOX * unit) / DRAWN})`
const middle = (el: Element) => {
  const box = el.getBoundingClientRect()
  return { left: box.left, x: box.left + box.width / 2, y: box.top + box.height / 2, wide: box.width, high: box.height }
}
const between = (from: Stand, to: Stand, at: number): Stand => ({ x: from.x + (to.x - from.x) * at, y: from.y + (to.y - from.y) * at, unit: from.unit + (to.unit - from.unit) * at })

export interface Halves {
  to: (q: 0 | 1, at?: 'once') => void
  stop: () => void
}

/** `layer` holds the halves while they are on their way; before and after, the row's own S and the corner's are there. */
export function makeHalves(row: HTMLElement, layer: HTMLElement): Halves {
  const under = layer.previousElementSibling as HTMLElement
  const part = (name: string) => layer.querySelector<HTMLElement>(`[data-part="${name}"]`)!
  const start = () => row.closest('.sx-shell')?.querySelector<HTMLElement>('.sx-shell-start')
  let moves: Animation[] = []
  let target = 0

  const land = () => {
    for (const move of moves) move.cancel()
    moves = []
    for (const el of [row, under, layer, start()]) if (el) delete el.dataset.flying
  }

  const leave = (to: 0 | 1, corner: HTMLElement) => {
    const ground = corner.querySelector<HTMLElement>('.sx-start-ground')
    const edge = () => (ground ? new DOMMatrixReadOnly(getComputedStyle(ground).transform).e : 0)
    // Where the corner's ground ends before and after: while they fly it has no movement of its own (shell.css).
    const was = edge()
    for (const el of [row, under, layer, corner]) el.dataset.flying = ''
    const will = edge()
    const [open, page] = to ? [was, will] : [will, was]
    // Everything else is read here, and written after.
    const base = layer.getBoundingClientRect()
    const mark = corner.querySelector<HTMLElement>('.sx-shell-mark')!
    const s = middle(mark)
    const small: Stand = { x: s.x - base.left, y: s.y - base.top, unit: parseFloat(getComputedStyle(mark).getPropertyValue('--mark-size')) / BOX }
    const slots = Object.fromEntries((['left', 'right'] as const).map(side => [side, middle(row.querySelector(`[data-slot="${side}"]`)!)])) as Record<Side, ReturnType<typeof middle>>
    const inRow = (side: Side): Stand => {
      const slot = slots[side]
      const unit = slot.high / HOOK.high
      return { x: slot.x - base.left - (HOOK[side].x - BOX / 2) * unit, y: slot.y - base.top - (HOOK[side].y - BOX / 2) * unit, unit }
    }
    const [left, right] = [inRow('left'), inRow('right')]
    const hand = Math.abs(slots.left.y - s.y) > 100
    const word = corner.querySelector<HTMLElement>('.sx-shell-word')
    const letters = word?.offsetWidth ? middle(word.querySelector('.sx-word')!) : null
    const house = middle(row.querySelector('.sx-dock-house')!)
    const arrow = corner.querySelector<HTMLElement>('.sx-back-button')
    // On a page of the row the arrow is not there; on one further in it stands beside the S.
    const beside = arrow && (to ? !corner.dataset.place : getComputedStyle(arrow).opacity !== '0')
    const room = middle(mark).wide + (arrow ? parseFloat(getComputedStyle(arrow).marginLeft) : 0)
    const sWide = slots.left.wide

    const play = (el: Element | null | undefined, frames: Keyframe[]) => {
      if (el) moves.push(el.animate(frames, { duration: HALVES_MS, easing: to ? INTO : HOME, direction: to ? 'normal' : 'reverse', fill: 'both' }))
    }
    const gone = { visibility: 'hidden' } as const
    const seen = { visibility: 'visible' } as const
    const into = (side: Side, way: 1 | -1) => {
      const from = side === 'left' ? left : right
      play(part(`${side}-in`), [{ transform: stand(from), ...seen }, { transform: stand({ ...from, x: from.x + way * (sWide + 12) }), ...seen, offset: IN }, { transform: stand({ ...from, x: from.x + way * (sWide + 12) }), ...gone, offset: IN }, { transform: stand(from), ...gone }])
    }
    // The end of the row a half goes into is where its nearest name begins or ends.
    part('left-in').parentElement!.style.width = `${slots.left.left + sWide - base.left}px`
    part('right-in').parentElement!.style.left = `${slots.right.left - base.left}px`
    part('right-in').style.left = `${base.left - slots.right.left}px`
    into('right', -1)

    if (hand) {
      const arrowAt = (x: number) => ({ transform: `translateX(${x - room}px)`, opacity: 1 })
      const [comes, goes, stays] = beside ? [18, room - 6, room] : [-10, -10, -10]
      play(arrow, [{ ...arrowAt(0), ...seen }, { ...arrowAt(comes), ...seen, offset: GIVES }, { ...arrowAt(goes), ...(beside ? seen : gone), offset: GIVES }, { ...arrowAt(stays), ...(beside ? seen : gone) }])
      part('right').parentElement!.style.width = ''
      into('left', 1)
      for (const side of ['left', 'right'] as const) {
        const apart = { ...small, x: small.x + (side === 'left' ? -1 : 1) * 8 }
play(part(side), [{ transform: stand(apart), ...gone }, { transform: stand(apart), ...gone, offset: GIVES }, { transform: stand(apart), ...seen, offset: GIVES }, { transform: stand(small), ...seen }])
      }
    } else {
      play(part('left'), [{ transform: stand(left), ...seen }, { transform: stand(small), offset: FIRST }, { transform: stand(small), ...seen }])
      // It comes out from behind the ground of the house.
      const behind = between(right, small, Math.min(1, (right.x - house.x + base.left) / (right.x - small.x)))
      // Over the land it is behind the row, and in the corner over the ground there, so there are two of it.
      part('right').parentElement!.style.width = `${(open + slots.left.left - base.left) / 2}px`
      for (const one of [part('right'), under.firstElementChild!]) play(one, [{ transform: stand(behind), ...gone }, { transform: stand(behind), ...gone, offset: OUT }, { transform: stand(behind), ...seen, offset: OUT }, { transform: stand(small), ...seen }])
      if (letters && word) {
        // The name is there up to the bend of the left half, which hides where it ends.
        const bend = ({ x, unit }: Stand) => x + (17.5 - 32) * unit
        const ends = letters.left - base.left + letters.wide
        const meets = Math.max(0, Math.min(FIRST - 0.01, FIRST * ((bend(left) - ends) / (bend(left) - bend(small)))))
        const window = word.querySelector('.sx-word-window')
        const [there, away] = [(by: number) => ({ transform: `translateX(${by}px)` }), -letters.wide - 2]
        play(window, [there(0), { ...there(0), offset: meets }, { ...there(away), offset: FIRST }, there(away)])
        play(word.querySelector('.sx-word'), [there(0), { ...there(0), offset: meets }, { ...there(-away), offset: FIRST }, there(-away)])
        play(ground, page > open ? [there(open), there(page)] : [there(open), { ...there(open), offset: meets }, there(page)])
      }
    }
    moves[0]!.onfinish = land
  }

  return {
    to: (to, at) => {
      const corner = start()
      if (at === 'once' || !corner || prefersReducedMotion() || document.hidden || typeof layer.animate !== 'function') {
        target = to
        return land()
      }
      if (to === target) return
      target = to
      if (moves.length) return moves.forEach(move => move.reverse())
      leave(to, corner)
    },
    stop: land,
  }
}
