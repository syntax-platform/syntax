// The equals signs of the question and of every line stand in one line down the page, as they are written on paper. A line
// with no equals sign yet ends where its own will stand, so that nothing moves when it is typed.
import { useEffect, useLayoutEffect, type RefObject } from 'react'

/** The room the typesetter leaves before an equals sign, in the size of the letters. */
const ROOM = 0.2778
/** Half an equals sign. Two sizes of letters stand by its middle. */
const HALF = 0.389

interface Measured { box: HTMLElement; from: number; left: number; right: number; asked: boolean }

function measure(box: HTMLElement, edge: number): Measured | null {
  const set = box.querySelector<HTMLElement>('.sx-maths-set'), all = set?.querySelector<HTMLElement>('.katex')
  if (!set || !all) return null
  const whole = set.getBoundingClientRect()
  const sign = [...set.querySelectorAll('.katex-html > .base > .mrel')].find(one => one.textContent === '=')
  const at = sign?.getBoundingClientRect(), size = parseFloat(getComputedStyle(all).fontSize)
  const left = at ? at.left + at.width / 2 - whole.left : whole.width + (whole.width > 1 ? (ROOM + HALF) * size : 0)
  return { box, from: box.getBoundingClientRect().left - edge, left, right: Math.max(0, whole.width - left), asked: box.dataset.lined === 'asked' }
}

export function lineUp(page: HTMLElement): void {
  const { left: edge, width } = page.getBoundingClientRect()
  if (!width) return
  const all = [...page.querySelectorAll<HTMLElement>('[data-lined]')].flatMap(box => measure(box, edge) ?? [])
  const style = getComputedStyle(page), from = parseFloat(style.getPropertyValue('--from')) || 0, to = width - (parseFloat(style.getPropertyValue('--to')) || 0)
  const most = (side: 'left' | 'right', of: readonly Measured[]) => Math.max(0, ...of.map(one => one[side]))
  const asked = all.filter(one => one.asked)
  // The question stands in the middle and its lines go by it. A line too long for that moves them over, and on a small
  // screen one that is long on both sides goes its own way.
  const middle = asked.length ? (width - most('left', asked) - most('right', asked)) / 2 + most('left', asked) : width * 0.44
  const at = Math.max(from + most('left', all), Math.min(middle, to - most('right', all)))
  const question = page.querySelector<HTMLElement>('.sx-sol-given')
  page.style.setProperty('--asked', `${question?.offsetHeight ?? 0}px`)
  for (const { box, from: its, left, right } of all) box.style.setProperty('--in', `${(Math.max(from, Math.min(at - left, to - left - right)) - its).toFixed(1)}px`)
}

export function useLineUp(page: RefObject<HTMLElement | null>, ...when: readonly unknown[]): void {
  useLayoutEffect(() => { if (page.current) lineUp(page.current) }, [page, ...when]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = page.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const again = () => lineUp(el)
    const seen = new ResizeObserver(again)
    seen.observe(el)
    // The letters of maths are wider than those that stand in for them until they have come.
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => { seen.disconnect(); document.fonts?.removeEventListener?.('loadingdone', again) }
  }, [page])
}
