/**
 * Works out where everything of the row stands and tells the style sheets (row.css, mark.css), once for a window of this
 * size, so that nothing is measured while it moves: where each half of the S goes, and how the line lies under each name.
 * Everything is read where it is laid out, whatever is moving.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook and how tall a hook is. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }
/** The line is drawn this wide (row.css) and stretched from there. */
const LINE = 100

export function placeRow(root: HTMLElement): void {
  const [mark, row] = [root.querySelector<HTMLElement>('.sx-home-mark')!, root.querySelector<HTMLElement>('.sx-places')!]
  if (!mark.offsetWidth) return
  // Read as fractions of a pixel, and against the row itself, which may be on its way somewhere.
  const [markStyle, rowStyle, moved] = [getComputedStyle(mark), getComputedStyle(row), row.getBoundingClientRect()]
  const inRow = (el: HTMLElement) => {
    const { left, top, width, height } = el.getBoundingClientRect()
    return { x: left - moved.left + parseFloat(rowStyle.marginLeft) - parseFloat(markStyle.left), y: top - moved.top + parseFloat(rowStyle.top) - parseFloat(markStyle.top), width, height }
  }
  const put = (name: string, x: number, y: number, size: number) => {
    // On a page held in a hand the row stands a little further on (--row-aside), and the S with it.
    root.style.setProperty(name, `translate(calc(${x.toFixed(2)}px + var(--row-aside, 0px)), ${y.toFixed(2)}px) scale(${(size / mark.offsetWidth).toFixed(5)})`)
  }
  for (const side of ['left', 'right'] as const) {
    const { x, y, width, height } = inRow(row.querySelector<HTMLElement>(`[data-slot="${side}"]`)!)
    const size = (height * BOX) / HOOK
    put(`--half-${side}`, x + width / 2 - (MIDDLE[side].x / BOX) * size, y + height / 2 - (MIDDLE[side].y / BOX) * size, size)
  }
  const lower = row.querySelector<HTMLElement>('.sx-lower-half')
  if (lower) {
    // It may be under the edge, by as much as its own transform says.
    const { x, y, width } = inRow(lower)
    put('--half-whole', x, y - (new DOMMatrixReadOnly(getComputedStyle(lower).transform).m42), width)
  }
  for (const name of row.querySelectorAll<HTMLElement>('a')) {
    const room = parseFloat(getComputedStyle(name).paddingLeft) || 0
    const { left, width } = name.getBoundingClientRect()
    row.style.setProperty(`--under-${name.dataset.place}`, `translateX(${(left - moved.left + room).toFixed(2)}px) scaleX(${((width - 2 * room) / LINE).toFixed(5)})`)
  }
}
