import { PAST, type CellSize } from './cell'

/**
 * Where the pieces of the S and of the row stand when Home is closed, when it is open and on a page, given to the style
 * sheet (row.css, mark.css) as lengths, so all of it stays on one edge-attached transition and can turn round at any moment.
 *
 * Open, each half of the S stands in the room kept for it at either end of the names. Closed, the dock tucks flush past its
 * own screen edge (never detaching to float mid-air). On a page the row ends with its last name.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook and how tall a hook is. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }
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
  const at = boxOf(mark, root)
  const names = boxOf(ground, root)
  const home = boxOf(house, root)
  const slots = { left: boxOf(left, root), right: boxOf(right, root) }
  const round = parseFloat(getComputedStyle(ground).getPropertyValue('--notch-round')) || 22
  const foot = names.y > root.offsetHeight / 2

  const set = (el: HTMLElement, name: string, value: string) => el.style.setProperty(name, value)
  for (const side of ['left', 'right'] as const) {
    const slot = slots[side]
    const open = (slot.h * BOX) / HOOK
    const x = slot.x + slot.w / 2 - (MIDDLE[side].x / BOX) * open
    const y = slot.y + slot.h / 2 - (MIDDLE[side].y / BOX) * open
    set(root, `--half-${side}`, shift(x - at.x, y - at.y, open / at.w))
  }

  // The middle piece starts behind the left end and stops short of the right one (row.css).
  const inset = { left: slots.left.w + round + 12, right: round }
  const wide = Math.max(1, names.w - inset.left - inset.right)
  set(root, '--middle-from', px(inset.left))
  set(root, '--page-middle', `scaleX(${((wide - slots.right.w) / wide).toFixed(4)})`)
  set(root, '--slot', px(slots.right.w))

  for (const flipped of root.querySelectorAll<SVGGElement>('.sx-dock-left > g')) {
    flipped.setAttribute('transform', foot ? `translate(0 ${names.h - PAST}) scale(1 -1)` : `translate(0 ${PAST})`)
  }

  return {
    high: names.h - PAST,
    round,
    names: slots.left.w,
    // At the edge of the window its ground goes on past it.
    isle: home.w + (home.x <= 1 ? BEYOND : 0),
    gap: GAP,
  }
}
