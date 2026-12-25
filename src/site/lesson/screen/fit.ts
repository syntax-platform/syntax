// On a phone the words are one size on every page, and the question starts in one place: lesson.css sets both from
// the phone alone. Only what is pressed, dragged or looked at grows into the room a page has. This finds how much.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Stand } from './LessonStage'

const PHONE = '(max-width: 639px)'
const STEPS = 8
/** Room at the foot that a verdict rises into. Kept free, it moves nothing when it comes. All of it is there before
 *  what is pressed grows past SNUG, and what grows most leaves room for a reply of three lines. */
const VERDICT = 120
const LONG_VERDICT = 150
const SNUG = 3
/** More lines than this are a passage to read, so they are set as reading text is. */
const QUESTION_LINES = 6

function fitPage(stage: HTMLElement, column: HTMLElement): void {
  const { style } = column
  const questions = [...column.querySelectorAll<HTMLElement>('.sx-page-prompt')]
  for (const question of questions) {
    if (question.hasAttribute('data-long')) delete question.dataset.long
  }
  const longFlags = questions.map(question => {
    const line = parseFloat(getComputedStyle(question).lineHeight)
    return question.clientHeight > line * (QUESTION_LINES + 0.5)
  })
  questions.forEach((question, i) => {
    if (longFlags[i]) question.dataset.long = ''
  })
  const pad = getComputedStyle(stage)
  const room = stage.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom)
  // A graph is worth more than an empty foot.
  const graph = column.querySelector('.sx-plot') !== null
  // Keys under a picture have what they act on in sight, so the reply's place is free before anything grows.
  const keys = column.querySelector('.sx-lesson-view') !== null && column.querySelector('.sx-pad') !== null
  const keptAt = (s: number) =>
    graph ? (24 * s) / STEPS : s <= SNUG ? (keys ? VERDICT : (VERDICT * s) / SNUG) : VERDICT + ((LONG_VERDICT - VERDICT) * (s - SNUG)) / (STEPS - SNUG)
  style.setProperty('--drop', '0px')
  style.minHeight = '0'
  const fitsAt = (s: number) => {
    style.setProperty('--fit', String(s))
    return room - column.offsetHeight
  }
  let step = STEPS
  let left = fitsAt(STEPS)
  if (left < keptAt(STEPS)) {
    let lo = 0
    let hi = STEPS - 1
    step = 0
    left = 0
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const gap = fitsAt(mid)
      if (mid === 0 || gap >= keptAt(mid)) {
        step = mid
        left = gap
        if (mid === 0 && gap < 0) break
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }
    style.setProperty('--fit', String(step))
    left = room - column.offsetHeight
  }
  style.minHeight = ''
  style.setProperty('--drop', `${Math.max(0, Math.round(left - keptAt(step)))}px`)
}

/** On a computer only a graph is fitted: its plane takes the height that the rest of the page leaves. */
function fitPlane(stage: HTMLElement, column: HTMLElement): void {
  const plane = column.querySelector<SVGSVGElement>('.sx-plot-canvas')
  if (!plane) return
  const pad = getComputedStyle(stage)
  // Beside its question only what is written round the plane counts, and under it the whole page does.
  const figure = plane.closest<HTMLElement>('.sx-plot-figure')!
  const page = plane.closest<HTMLElement>('.sx-plot-page')
  const beside = page !== null && getComputedStyle(page).display === 'grid'
  const rest = (beside ? column.offsetHeight - page.offsetHeight + figure.offsetHeight : column.offsetHeight) - plane.getBoundingClientRect().height
  const room = stage.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom)
  column.style.setProperty('--plane', `${Math.max(200, Math.floor(room - rest))}px`)
}

export function useFittedPage(stage: RefObject<HTMLElement | null>, column: RefObject<HTMLElement | null>, stand: Stand): void {
  const now = useRef(stand)
  now.current = stand
  const again = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const page = column.current
    const frame = stage.current
    if (!page || !frame || typeof matchMedia !== 'function' || typeof ResizeObserver === 'undefined') return
    const phone = matchMedia(PHONE)
    let width = 0
    let height = 0
    const fit = () => {
      width = window.innerWidth
      height = frame.clientHeight
      if (phone.matches) return fitPage(frame, page)
      page.style.removeProperty('--fit')
      page.style.removeProperty('--drop')
      fitPlane(frame, page)
    }
    fit()
    // Fonts, figures and code arrive late. Once anything is touched, the button too, the page keeps its sizes.
    const late = new ResizeObserver(fit)
    for (const part of page.querySelectorAll('.sx-lesson-page > *, .sx-lesson-page > * > *')) late.observe(part)
    const settle = () => { if (now.current !== 'ready') late.disconnect() }
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    window.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    // A page made ready for a window that has changed since is fitted once more.
    again.current = () => { if (window.innerWidth !== width || frame.clientHeight !== height) fit() }
    return () => {
      late.disconnect()
      window.removeEventListener('pointerdown', settle, true)
      window.removeEventListener('keydown', settle, true)
      window.removeEventListener('resize', turned)
    }
  }, [stage, column])
  useLayoutEffect(() => { if (stand === 'here') again.current?.() }, [stand])
}
