// What every slot with typeset maths in it shares: the drawn faces of its keys, and where a press on the maths puts the cursor.
import type { JSX } from 'react'
import type { Cursor } from '@syntax-platform/course/parts/keypad/entry'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
/** The drawn faces of the keys that are not a character. */
export const FACES: Record<string, JSX.Element> = {
  fraction: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M5 14h18" {...S} strokeWidth={2.2} /><rect x="9.5" y="2.5" width="9" height="8" rx="2" fill="currentColor" /><rect x="9.5" y="17.5" width="9" height="8" rx="2" {...S} /></svg>,
  power: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><rect x="4" y="10.5" width="13" height="13" rx="2.5" {...S} /><rect x="19" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" /></svg>,
  root: <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><path d="M2.5 15.5h3l3.6 8L13.5 4.5H26" {...S} strokeWidth={2.2} /><rect x="15.5" y="10" width="9" height="11" rx="2" fill="currentColor" /></svg>,
  left: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" {...S} strokeWidth={2} /></svg>,
  right: <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m9.5 6 6 6-6 6" {...S} strokeWidth={2} /></svg>,
  delete: <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5h11a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H9l-6.5-7z" {...S} /><path d="m11.5 9.5 5 5m0-5-5 5" {...S} /></svg>,
}

/** The place in typeset maths nearest a press, or the empty box pressed. Null when nothing is written yet. */
export function placePressed(maths: HTMLElement, x: number, y: number): Cursor | null {
  const numbers = (text: string) => text.split('.').map(Number)
  const hole = [...maths.querySelectorAll<HTMLElement>('[data-row]')].find(el => { const r = el.getBoundingClientRect(); return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4 })
  if (hole) return { path: numbers(hole.dataset.row!), at: 0 }
  // The smallest item under the press, or the nearest one beside it.
  let best: { el: HTMLElement; r: DOMRect; area: number; far: number } | null = null
  for (const el of maths.querySelectorAll<HTMLElement>('[data-place]')) {
    const r = el.getBoundingClientRect()
    const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    const far = inside ? 0 : Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
    const area = r.width * r.height
    if (!best || far < best.far || (far === best.far && area < best.area)) best = { el, r, area, far }
  }
  if (!best) return null
  const path = numbers(best.el.dataset.place!)
  const k = path.pop()!
  return { path, at: x < best.r.left + best.r.width / 2 ? k : k + 1 }
}
