import { EDGE } from '../TheS'
import { HOOK_LINE, PAST, type CellSize } from './cell'

/**
 * Where the pieces of the S and of the row stand when Home is closed, when it is open and on a page, given to the style
 * sheet (row.css, mark.css) as lengths, so all of it is one transition and can turn round at any moment.
 *
 * Open, each half of the S stands in the room kept for it at either end of the names. Closed, the row is folded up behind
 * the middle stroke of the S, where the S's own ground hides it. On a page the row ends with its last name.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook, how tall a hook is, and its middle stroke. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }
const FOLD = { x: 10.5, y: 14.75 - EDGE * 0.8, wide: 17, high: 8.5 + EDGE * 1.6 }
/** On a computer the two grounds stand this far apart; so do they in a hand, where the house's goes on past the window. */
const GAP = 8
const BEYOND = 40

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const px = (value: number) => `${value.toFixed(2)}px`
const shift = (x: number, y: number, scale = 1) => `translate(${px(x)}, ${px(y)}) scale(${scale.toFixed(4)})`

/** Where something stands in the row, whatever it is inside of. */
function boxOf(el: HTMLElement, root: HTMLElement): Box {
  const box = { x: 0, y: 0, w: el.offsetWidth, h: el.offsetHeight }
  for (let at: HTMLElement | null = el; at && at !== root; at = at.offsetParent as HTMLElement | null) {
    box.x += at.offsetLeft
    box.y += at.offsetTop
  }
  return box
}

/** Reads all of it once and then writes all of it. Null while there is nothing to measure. */
export function measure(root: HTMLElement): CellSize | null {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)
  const [mark, ground, house, left, right] = ['.sx-home-mark', '.sx-dock-ground', '.sx-dock-house', '[data-slot="left"]', '[data-slot="right"]'].map(find)
  if (!mark?.offsetWidth || !ground || !house || !left || !right) return null
  // The house stands by this (row.css), so it is known before the house is read.
  root.style.setProperty('--slot', px(right.offsetWidth))
  const at = boxOf(mark, root)
  const names = boxOf(ground, root)
  const home = boxOf(house, root)
  const slots = { left: boxOf(left, root), right: boxOf(right, root) }
  const words = [...root.querySelectorAll<HTMLElement>('.sx-place')].map(word => [word, boxOf(word, root)] as const)
  const style = getComputedStyle(ground)
  const round = parseFloat(style.getPropertyValue('--notch-round')) || 22
  const drawing = parseFloat(style.fontSize)
  const foot = names.y > root.offsetHeight / 2

  const set = (el: HTMLElement, name: string, value: string) => el.style.setProperty(name, value)
  for (const side of ['left', 'right'] as const) {
    const slot = slots[side]
    const open = (slot.h * BOX) / HOOK
    const x = slot.x + slot.w / 2 - (MIDDLE[side].x / BOX) * open
    const y = slot.y + slot.h / 2 - (MIDDLE[side].y / BOX) * open
    set(root, `--half-${side}`, shift(x - at.x, y - at.y, open / at.w))
  }

  const unit = at.w / BOX
  const fold = { x: at.x + FOLD.x * unit, y: at.y + FOLD.y * unit, w: FOLD.wide * unit, h: FOLD.high * unit }
  const scale = fold.h / names.h
  // The middle piece starts behind the left end and stops short of the right one (row.css).
  const inset = { left: slots.left.w + round + 12, right: round }
  const wide = names.w - inset.left - inset.right
  const y = fold.y - names.y
  set(root, '--fold-left', shift(fold.x - names.x, y, scale))
  set(root, '--fold-middle', `translate(${px(fold.x + 6 - names.x - inset.left)}, ${px(y)}) scale(${((fold.w - 6 - round * scale) / wide).toFixed(4)}, ${scale.toFixed(4)})`)
  set(root, '--fold-right', shift(fold.x + fold.w - names.x - names.w, y, scale))
  set(root, '--middle-from', px(inset.left))
  set(root, '--page-middle', `scaleX(${((wide - slots.right.w) / wide).toFixed(4)})`)
  for (const [word, box] of words) set(word, '--fold', shift(fold.x + fold.w / 2 - box.x - box.w / 2, fold.y + fold.h / 2 - box.y - box.h / 2, 0.4))

  const hook = (side: 'left' | 'right') => ({ x: slots[side].x + slots[side].w / 2 - names.x, y: slots[side].y + slots[side].h / 2 - names.y, unit: slots[side].h / HOOK })
  const other = hook('right')
  const line = root.querySelector<SVGPathElement>('.sx-dock-right path')
  line?.setAttribute('transform', `translate(${(other.x - 34.125 * other.unit).toFixed(2)} ${(other.y - 39.25 * other.unit).toFixed(2)}) scale(${other.unit.toFixed(4)})`)
  line?.setAttribute('stroke-width', String(HOOK_LINE))
  for (const flipped of root.querySelectorAll<SVGGElement>('.sx-dock-left > g')) flipped.setAttribute('transform', foot ? `translate(0 ${names.h - PAST}) scale(1 -1)` : `translate(0 ${PAST})`)

  return {
    high: names.h - PAST,
    round,
    names: slots.left.w,
    isle: home.w + (foot ? BEYOND : 0),
    gap: GAP,
    hook: hook('left'),
    house: { x: home.x + home.w / 2 - names.x, y: hook('left').y, size: drawing },
  }
}
