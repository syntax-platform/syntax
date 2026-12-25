/**
 * Tells the style sheet (mark.css) how far each half of the S goes from the whole one in the middle of a closed Home to the
 * room kept for it at its end of the row. Everything is read where it is laid out, whatever is moving.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook and how tall a hook is. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }

export function placeHalves(root: HTMLElement): void {
  const [mark, tab] = [root.querySelector<HTMLElement>('.sx-home-mark')!, root.querySelector<HTMLElement>('.sx-tab .sx-s')]
  if (!mark.offsetWidth) return
  // In a hand the S stays whole and goes to Home's tab. That one may still be small from the press, so only its middle is read.
  if (tab) {
    const at = tab.getBoundingClientRect()
    const size = tab.offsetWidth
    const [x, y] = [(at.left + at.right - size) / 2 - mark.offsetLeft, (at.top + at.bottom - size) / 2 - mark.offsetTop]
    const whole = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(size / mark.offsetWidth).toFixed(4)})`
    for (const side of ['left', 'right']) root.style.setProperty(`--half-${side}`, whole)
    return
  }
  const row = root.querySelector<HTMLElement>('.sx-places')!
  for (const side of ['left', 'right'] as const) {
    const slot = row.querySelector<HTMLElement>(`[data-slot="${side}"]`)!
    const size = (slot.offsetHeight * BOX) / HOOK
    const x = row.offsetLeft + slot.offsetLeft + slot.offsetWidth / 2 - (MIDDLE[side].x / BOX) * size - mark.offsetLeft
    const y = row.offsetTop + slot.offsetTop + slot.offsetHeight / 2 - (MIDDLE[side].y / BOX) * size - mark.offsetTop
    root.style.setProperty(`--half-${side}`, `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(size / mark.offsetWidth).toFixed(4)})`)
  }
}
