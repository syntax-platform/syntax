// What moves when a page changes or is judged. Pages move by transform and opacity only.
import { useLayoutEffect, type RefObject } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { allBut, pictureStays } from './stays'

const OUT = 'cubic-bezier(.2,.8,.2,1)'
/** Room between the lowest answer and the shelf after a check. */
const CLEAR = 12
const CLOSE = 8

/** Begins a movement once everything drawn with it has been measured, and still before it is seen. Begun at once, it would be
 *  worked out by the next size that is asked for. */
export function afterSizes(begin: () => void): () => void {
  let left = false
  queueMicrotask(() => { if (!left) begin() })
  return () => { left = true }
}

/** The old page fades where it stood. The new one is only seen once the words of the old can no longer be read: both at once
 *  are two texts over each other. */
const LEAVES_MS = 90
const ARRIVES_AFTER_MS = 60

export function pageLeaves(stage: HTMLElement | null, gone: () => void): (() => void) | undefined {
  if (!stage) return
  let fade: Animation | undefined
  const stop = afterSizes(() => {
    fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LEAVES_MS, easing: 'ease-out', fill: 'forwards' })
    fade.onfinish = gone
  })
  return () => {
    stop()
    fade?.cancel()
  }
}

const RIDES_UP: KeyframeAnimationOptions = { duration: 260, easing: OUT }
const RIDES_DOWN: KeyframeAnimationOptions = { duration: 200, easing: 'cubic-bezier(.4,0,.6,1)' }

/** On a phone the robot stands on what the lesson says, so it goes up with a reply and down after it, on the ground of that
 *  reply. Returns a way to stop. */
export function robotRides(shelf: HTMLElement | null): (() => void) | undefined {
  const note = shelf?.querySelector<HTMLElement>(':scope > .sx-lesson-note')
  if (!shelf || !note || typeof ResizeObserver === 'undefined') return
  let was = note.offsetHeight
  const watch = new ResizeObserver(() => {
    const by = note.offsetHeight - was
    was += by
    const robot = shelf.querySelector<HTMLElement>(':scope > .sx-robot')
    if (!by || !robot?.animate || prefersReducedMotion()) return
    for (const part of [robot, shelf.querySelector<HTMLElement>('.sx-lesson-band:not([aria-hidden])')]) part?.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], by > 0 ? RIDES_UP : RIDES_DOWN)
  })
  watch.observe(note, { box: 'border-box' })
  return () => watch.disconnect()
}

/** The ground of a reply goes down the way it came, under the button, instead of being gone at once. */
export function shelfLeaves(shelf: HTMLElement | null): void {
  const band = shelf?.querySelector<HTMLElement>('.sx-lesson-band')
  if (!shelf || !band?.animate || prefersReducedMotion()) return
  const left = document.createElement('div')
  left.className = 'sx-lesson-band'
  left.ariaHidden = 'true'
  Object.assign(left.style, { top: 'auto', height: `${band.offsetHeight}px`, background: getComputedStyle(band).backgroundColor, animation: 'none' })
  shelf.prepend(left)
  shelf.dataset.leaves = ''
  // Under the robot's feet it goes only as far as the robot does.
  const note = matchMedia(PHONE).matches && shelf.querySelector(':scope > .sx-robot') ? shelf.querySelector<HTMLElement>('.sx-lesson-note') : null
  left.animate(note ? [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: `translateY(${note.offsetHeight}px)`, opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(100%)' }], { ...RIDES_DOWN, fill: 'forwards' }).onfinish = () => {
    left.remove()
    if (!shelf.querySelector('.sx-lesson-band[aria-hidden]')) delete shelf.dataset.leaves
  }
}

/** A page comes in from the side it lies on: the next one from the right, an earlier one from the left. The picture that it
 *  goes on with from the page before is there already, and only the rest comes in. */
export function pageArrives(column: HTMLElement | null, from: 'left' | 'right' = 'right'): void {
  afterSizes(() => {
    if (!column?.animate) return
    const less = prefersReducedMotion()
    const stays = pictureStays(column.parentElement?.parentElement?.querySelector<HTMLElement>(":scope > [data-stand='gone']") ?? null, column, less)
    const comes: Keyframe[] = less ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${from === 'left' ? -16 : 16}px)` }, { opacity: 1, transform: 'none' }]
    for (const part of stays ? allBut(stays, column) : [column]) part.animate(comes, { duration: less ? 120 : 240, delay: ARRIVES_AFTER_MS, easing: OUT, fill: 'backwards' })
  })
}

/** Tells how tall the page's stage is while nothing is said, for the page after it to be made ready at that size. */
export function useRestingHeight(column: RefObject<HTMLElement | null>, resting: boolean, onRest: (height: number) => void): void {
  useLayoutEffect(() => {
    const stage = column.current?.parentElement
    if (!stage || !resting) return
    const measure = () => onRest(stage.offsetHeight)
    // Asked for where the browser lays the page out anyway.
    const asked = requestAnimationFrame(measure)
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    watch?.observe(stage)
    return () => {
      cancelAnimationFrame(asked)
      watch?.disconnect()
    }
  }, [column, resting, onRest])
}

/** Keys and tiles that are checked have done their work, so a reply may lie over them, and over the foot of what a program printed. Over live maths only on a very low phone, where the drawing needs its place and the reply says the numbers. */
/** Takes the learner down a page because they asked. It counts as their own scrolling, so the robot that reads does not
 *  bring the page back to its word (robot/reader.ts). */
export function goesDown(page: Element | null | undefined, by: number): void {
  if (!page || by <= 0) return
  page.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: by }))
  page.scrollBy?.({ top: by, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

export const USED = '.sx-plot-maths, .sx-pad, .sx-tiles-tray, .sx-code-result, .sx-order > .sx-code-room'
/** The title of an output and its first line stay in sight. */
const OUTPUT_SEEN = 84
const PHONE = '(max-width: 639px)'
const LOW_PHONE = '(max-width: 639px) and (max-height: 600px)'
export const coverable = (used: HTMLElement) => used.matches('.sx-plot-maths') && !matchMedia(LOW_PHONE).matches ? 0 : Math.max(0, used.offsetHeight - (used.matches('.sx-code-result') ? OUTPUT_SEEN : 0))

/** Sliders whose picture stands over them. Once the page is over the picture shows the answer, and a reply may lie over them. */
export const OVER_WITH = '.sx-plot-sliders'

/** What an answer led to: the lamps it lit, and the place of what the program prints, which comes a moment after the reply. */
const CAME = '.sx-circuit-lamp, .sx-gaps > .sx-code-room'
/** What the learner has to change to get there. It stays in sight, whatever else would be shown. */
const CHANGED = '.sx-circuit-switch, .sx-gaps .sx-space'
/** The one wrong pair that the reply is about. */
const TOLD = '.sx-match-side[data-look="again"]:not([data-aside])'

/** Scrolls the page until every answer is clear of the shelf, and then what came of it, as far as there is room for both.
 *  Returns a way to stop. */
export function showAnswers(stage: HTMLElement | null, column: HTMLElement | null, ended: boolean): (() => void) | undefined {
  // A hint is read together with its question, so that stays, and what has no room can be scrolled to.
  if (!stage || !column || column.querySelector('[data-refits=hint], [data-refits=held]')) return
  const parts = [...column.querySelectorAll('.sx-page-choices, .sx-part, .sx-see-controls, .sx-many[data-placed] > .sx-page-view')].filter(part => !ended || !part.matches(OVER_WITH))
  const came = [...column.querySelectorAll<HTMLElement>(CAME)]
  if (!parts.length && !came.length) return
  const { top, bottom } = stage.getBoundingClientRect()
  /** The key that draws from the bowl is not what was answered. On a phone the reply lies over all of it, or over none of it. */
  const draws = column.querySelector('.sx-see-try')
  const key = draws && matchMedia(PHONE).matches ? draws.getBoundingClientRect() : null
  const cut = !!key && key.top < bottom && key.bottom > bottom
  const lowest = (part: Element) => {
    if (key && part.matches('.sx-see-controls')) return stage.scrollTop + key.top >= bottom ? key.top : key.bottom + CLEAR
    const used = part.querySelector<HTMLElement>(USED)
    // Solve the clues takes its empty tray away, and what stands under it is used up as well.
    return used?.offsetHeight ? used.getBoundingClientRect().bottom - coverable(used) : (used?.previousElementSibling ?? part).getBoundingClientRect().bottom + CLEAR
  }
  const answers = Math.max(...parts.map(lowest)) - bottom
  const more = Math.max(...came.map(one => one.matches('.sx-code-room') ? one.getBoundingClientRect().top + Math.min(one.offsetHeight, OUTPUT_SEEN) : one.getBoundingClientRect().bottom)) - bottom
  const most = Math.min(...[...column.querySelectorAll(CHANGED)].map(one => one.getBoundingClientRect().top)) - top - CLOSE
  const told = (column.querySelector(TOLD)?.getBoundingClientRect().top ?? Infinity) - top - CLOSE
  /** Only a pair that has gone off the top brings the page back up. */
  const above = told < -CLOSE
  const hidden = above ? told : Math.min(Math.max(answers, Math.min(more, most)), told)
  // An answer that only stands a little close to the shelf is not worth a movement.
  if (hidden <= CLOSE && !above && !cut) return
  const from = stage.scrollTop
  if (prefersReducedMotion()) {
    stage.scrollTop = from + hidden
    return
  }
  const began = performance.now()
  let frame = requestAnimationFrame(function step(now) {
    const part = Math.min(1, Math.max(0, (now - began) / 180))
    stage.scrollTop = from + hidden * (1 - (1 - part) ** 3)
    if (part < 1) frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
}
