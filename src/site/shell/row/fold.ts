/**
 * Tells the style sheet (mark.css) how far each half of the S goes from the whole one in the middle of a closed Home to the
 * room kept for it at its end of the row. Everything is read where it is laid out, whatever is moving.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook and how tall a hook is. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }

/** What has to be told again, which is nothing as long as the row is laid out as it was. */
export function placeOfHalves(root: HTMLElement): (readonly [name: string, place: string])[] {
  const [mark, row] = [root.querySelector<HTMLElement>('.sx-home-mark')!, root.querySelector<HTMLElement>('.sx-places')!]
  if (!mark.offsetWidth) return []
  return (['left', 'right'] as const).map(side => {
    const slot = row.querySelector<HTMLElement>(`[data-slot="${side}"]`)!
    const size = (slot.offsetHeight * BOX) / HOOK
    const x = row.offsetLeft + slot.offsetLeft + slot.offsetWidth / 2 - (MIDDLE[side].x / BOX) * size - mark.offsetLeft
    const y = row.offsetTop + slot.offsetTop + slot.offsetHeight / 2 - (MIDDLE[side].y / BOX) * size - mark.offsetTop
    return [`--half-${side}`, `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(size / mark.offsetWidth).toFixed(4)})`] as const
  }).filter(([name, place]) => root.style.getPropertyValue(name) !== place)
}
