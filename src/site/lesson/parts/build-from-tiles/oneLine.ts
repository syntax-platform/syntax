// A line of maths stays on one row: first its parts stand closer, then it is set smaller. Only a line that is still too
// long folds, and then at its full size.
import { useLayoutEffect, type RefObject } from 'react'

const SMALLER = [1, 0.95, 0.9, 0.85]

function keepOnOneLine(line: HTMLElement): void {
  line.removeAttribute('data-close')
  // Worked out under each other, it has its rows already.
  if (line.hasAttribute('data-finds')) return
  // Read first: laid out on one row, a line that is too long pushes its own card wider.
  // Beside a figure the card is only as wide as its line, so it is asked how wide it may be.
  const board = line.closest<HTMLElement>('.sx-tiles-board')
  if (board) board.style.justifySelf = 'stretch'
  const card = line.clientWidth
  if (board) board.style.justifySelf = ''
  /** Its pieces are the same size in the tray, so all of them are told. */
  const all = line.closest<HTMLElement>('.sx-tiles') ?? line
  const fits = () => {
    const { paddingLeft, paddingRight } = getComputedStyle(line)
    const steps = [...line.querySelectorAll<HTMLElement>(':scope > .sx-tiles-step')]
    const wide = steps.reduce((sum, step) => sum + step.offsetWidth + 2 * parseFloat(getComputedStyle(step).marginLeft), 0)
    return wide <= card - parseFloat(paddingLeft) - parseFloat(paddingRight)
  }
  line.setAttribute('data-measuring', '')
  if (!fits()) {
    line.setAttribute('data-close', '')
    const size = SMALLER.find(one => {
      all.style.setProperty('--smaller', String(one))
      return fits()
    })
    if (!size) line.removeAttribute('data-close')
  }
  line.removeAttribute('data-measuring')
}

/** `says` is what the line is made of. What the learner puts in it changes nothing, as every space has its full width. */
export function useOneLine(line: RefObject<HTMLElement | null>, says: unknown): void {
  useLayoutEffect(() => {
    const el = line.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const parts = [...el.querySelectorAll<HTMLElement>('.sx-tiles-fixed')]
    const sizes = () => [el, ...parts].map(part => `${part.offsetWidth} ${part.offsetHeight}`).join()
    let left = ''
    const keep = () => { keepOnOneLine(el); left = sizes() }
    keep()
    // A late font, another width, or smaller tiles on a full page. Keeping it on one line changes what is watched, so it waits for the next frame and never
    // answers its own change.
    let next = 0
    const watch = new ResizeObserver(() => { next ||= requestAnimationFrame(() => { next = 0; if (sizes() !== left) keep() }) })
    for (const part of [el, ...parts]) watch.observe(part)
    return () => { watch.disconnect(); cancelAnimationFrame(next) }
  }, [line, says])
}
