import { useLayoutEffect, type RefObject } from 'react'
import { EDGE } from '../shell/TheS'

/**
 * Where the pieces of the S stand when Home is closed and when it is open, given to the style sheet (homeMark.css) as
 * lengths. The halves and the ground between them are one transition, so they stay together all the way and can turn
 * round at any moment.
 *
 * Open, each half stands in the slot kept for it at either end of the places. Closed, the notch the places stand on is
 * folded up behind the middle stroke of the S, where the S's own ground hides it.
 */

/** The S in its own box of 38 by 38 (TheS): the middle of each hook, how tall a hook is, and its middle stroke. */
const BOX = 38
const HOOK = 23
const MIDDLE = { left: { x: 16.875, y: 11.75 }, right: { x: 21.125, y: 26.25 } }
const FOLD = { x: 10.5, y: 14.75 - EDGE * 0.8, wide: 17, high: 8.5 + EDGE * 1.6 }

/** The hills stand this far above the ground's edge, so a little green always shows. */
const HILLS = 30

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Where the notch hides, for an S of this size at this place. */
function behindTheS(mark: Box): Box {
  const unit = mark.w / BOX
  return { x: mark.x + FOLD.x * unit, y: mark.y + FOLD.y * unit, w: FOLD.wide * unit, h: FOLD.high * unit }
}

const px = (value: number) => `${value.toFixed(2)}px`

/** The notch's three pieces moved from where they stand onto `to`: its ends keep their shape, only the middle stretches. */
function pieces(from: Box, to: Box, round: number) {
  const scale = to.h / from.h
  const y = px(to.y - from.y)
  const inner = { from: from.w - 2 * round, to: Math.max(0, to.w - 2 * round * scale) }
  return {
    left: `translate(${px(to.x - from.x)}, ${y}) scale(${scale.toFixed(4)})`,
    middle: `translate(${px(to.x + round * scale - from.x - round)}, ${y}) scale(${(inner.to / inner.from).toFixed(4)}, ${scale.toFixed(4)})`,
    right: `translate(${px(to.x + to.w - from.x - from.w)}, ${y}) scale(${scale.toFixed(4)})`,
  }
}

/** Where something stands on Home, whatever it is inside of. */
function boxOf(el: HTMLElement, home: HTMLElement): Box {
  const box = { x: 0, y: 0, w: el.offsetWidth, h: el.offsetHeight }
  for (let at: HTMLElement | null = el; at && at !== home; at = at.offsetParent as HTMLElement | null) {
    box.x += at.offsetLeft
    box.y += at.offsetTop
  }
  return box
}

function place(home: HTMLElement, apart: boolean): void {
  const find = (selector: string) => home.querySelector<HTMLElement>(selector)
  const mark = find('.sx-home-mark')
  const nav = find('.sx-places')
  const ground = find('.sx-home-ground')
  if (!mark || !nav) return
  const set = (name: string, value: string) => home.style.setProperty(name, value)
  const at = boxOf(mark, home)
  for (const side of ['left', 'right'] as const) {
    const kept = [...nav.querySelectorAll<HTMLElement>(`[data-slot="${side}"]`)].find(slot => slot.offsetWidth > 0)
    if (!kept) return
    const slot = boxOf(kept, home)
    const open = (slot.h * BOX) / HOOK
    const x = slot.x + slot.w / 2 - (MIDDLE[side].x / BOX) * open
    const y = slot.y + slot.h / 2 - (MIDDLE[side].y / BOX) * open
    set(`--half-${side}`, `translate(${px(x - at.x)}, ${px(y - at.y)}) scale(${(at.w ? open / at.w : 1).toFixed(4)})`)
  }
  const fold = behindTheS(at)
  for (const notch of nav.querySelectorAll<HTMLElement>('.sx-notch-ground')) {
    const folded = pieces(boxOf(notch, home), fold, parseFloat(getComputedStyle(notch).getPropertyValue('--notch-round')) || 22)
    for (const [piece, move] of Object.entries(folded)) notch.style.setProperty(`--fold-${piece}`, move)
  }
  for (const word of nav.querySelectorAll<HTMLElement>('.sx-place')) {
    const box = boxOf(word, home)
    word.style.setProperty('--fold', `translate(${px(fold.x + fold.w / 2 - box.x - box.w / 2)}, ${px(fold.y + fold.h / 2 - box.y - box.h / 2)}) scale(0.4)`)
  }
  const shell = home.closest<HTMLElement>('.sx-shell')
  if (apart && ground) shell?.style.setProperty('--home-ridge', `${ground.offsetTop - HILLS}px`)
  else shell?.style.removeProperty('--home-ridge')
}

/** Keeps every piece's two places right for whatever size the window, the words and the ground come out. */
export function useFold(root: RefObject<HTMLElement | null>, apart: boolean): void {
  useLayoutEffect(() => {
    const home = root.current
    if (!home) return
    // Measuring it the first time would otherwise start it moving from where it has never stood.
    const first = !home.style.getPropertyValue('--half-left')
    if (first) home.dataset.still = ''
    place(home, apart)
    if (first) {
      void home.offsetWidth
      delete home.dataset.still
    }
    if (typeof ResizeObserver === 'undefined') return
    let size = `${home.offsetWidth} ${home.offsetHeight}`
    let settle = 0
    const watch = new ResizeObserver(() => {
      const now = `${home.offsetWidth} ${home.offsetHeight}`
      if (now !== size) {
        size = now
        home.dataset.still = ''
        window.clearTimeout(settle)
        settle = window.setTimeout(() => delete home.dataset.still, 120)
      }
      place(home, apart)
    })
    for (const part of [home, ...home.querySelectorAll('.sx-home-ground, .sx-places')]) watch.observe(part)
    return () => {
      watch.disconnect()
      window.clearTimeout(settle)
      delete home.dataset.still
    }
  }, [root, apart])
}
