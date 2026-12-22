// On a phone the words are one size on every page, and the question starts in one place: lesson.css sets both from
// the phone alone. Only what is pressed, dragged or looked at grows into the room a page has. This finds how much.
import { useLayoutEffect, type RefObject } from 'react'

const PHONE = '(max-width: 639px)'
const STEPS = 8
/** Room at the foot that a verdict rises into. Kept free, it moves nothing when it comes. */
const VERDICT = 120
/** More lines than this are a passage to read, so they are set as reading text is. */
const QUESTION_LINES = 6

export function fitPage(stage: HTMLElement, column: HTMLElement): void {
  const { style } = column
  for (const question of column.querySelectorAll<HTMLElement>('.sx-page-prompt, .sx-prompt')) {
    delete question.dataset.long
    const line = parseFloat(getComputedStyle(question).lineHeight)
    if (question.clientHeight > line * (QUESTION_LINES + 0.5)) question.dataset.long = ''
  }
  const pad = getComputedStyle(stage)
  const room = stage.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom)
  // A graph is worth more than an empty foot.
  const kept = column.querySelector('.sx-plot') ? 24 : VERDICT
  style.setProperty('--drop', '0px')
  style.alignSelf = 'flex-start'
  let step = STEPS
  let left = 0
  for (; ; step--) {
    style.setProperty('--fit', String(step))
    left = room - column.offsetHeight
    if (step === 0 || left >= kept * step / STEPS) break
  }
  style.alignSelf = ''
  style.setProperty('--drop', `${Math.max(0, Math.round(left - (step > 0 ? kept * step / STEPS : 0)))}px`)
}

export function useFittedPage(stage: RefObject<HTMLElement | null>, column: RefObject<HTMLElement | null>, pageKey: string): void {
  useLayoutEffect(() => {
    const page = column.current
    const frame = stage.current
    if (!page || !frame || typeof matchMedia !== 'function' || typeof ResizeObserver === 'undefined') return
    const phone = matchMedia(PHONE)
    let width = 0
    const fit = () => {
      width = window.innerWidth
      if (phone.matches) return fitPage(frame, page)
      page.style.removeProperty('--fit')
      page.style.removeProperty('--drop')
    }
    fit()
    // Fonts, figures and code arrive late. Once the page is touched it keeps its sizes.
    const late = new ResizeObserver(fit)
    for (const part of page.querySelectorAll('.sx-lesson-page > *, .sx-lesson-page > * > *')) late.observe(part)
    const settle = () => late.disconnect()
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    frame.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    return () => {
      settle()
      frame.removeEventListener('pointerdown', settle, true)
      window.removeEventListener('keydown', settle, true)
      window.removeEventListener('resize', turned)
    }
  }, [stage, column, pageKey])
}
