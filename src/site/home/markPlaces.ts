/**
 * Where each half of the S stands when Home is open: the slot kept for it at either end of the places. Given to the
 * style sheet as lengths, so opening and closing are one transition that can turn round at any moment.
 */

/** Each half in the mark's own box of 38 by 38 (TheS): the middle of its hook. Both hooks are 23 tall. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }

/** The hills stand this far above the ground's edge, so a little green always shows. */
const HILLS = 30

export function markPlaces(home: HTMLElement, apart: boolean): void {
  const mark = home.querySelector<HTMLElement>('.sx-home-mark')
  const ground = home.querySelector<HTMLElement>('.sx-home-ground')
  const shell = home.closest<HTMLElement>('.sx-shell')
  const slots = [...home.querySelectorAll<HTMLElement>('[data-slot]')]
  if (!mark || !ground || slots.length < 2) return
  const size = mark.offsetWidth
  const at = home.getBoundingClientRect()
  const boxes = slots.map(slot => {
    const box = slot.getBoundingClientRect()
    return { x: box.left - at.left, y: box.top - at.top, width: box.width, height: box.height }
  })
  for (const [index, side] of (['left', 'right'] as const).entries()) {
    const slot = boxes[index]!
    const open = (slot.height * BOX) / HOOK
    const x = slot.x + slot.width / 2 - (MIDDLE[side].x / BOX) * open
    const y = slot.y + slot.height / 2 - (MIDDLE[side].y / BOX) * open
    home.style.setProperty(`--${side}`, `translate(${(x - mark.offsetLeft).toFixed(1)}px, ${(y - mark.offsetTop).toFixed(1)}px) scale(${(size ? open / size : 1).toFixed(4)})`)
  }
  if (apart) shell?.style.setProperty('--home-ridge', `${ground.offsetTop - HILLS}px`)
  else shell?.style.removeProperty('--home-ridge')
}
