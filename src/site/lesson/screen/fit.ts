// A page is as large as its room lets it be, and the tallest reply it can give has its place kept free from the start, so
// nothing moves when one comes. On a phone the words are one size on every page (lesson.css), and what is pressed, dragged
// or looked at grows as far as there is room. On a computer it starts at its full size and gives way only when it must.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Stand } from './LessonStage'

const PHONE = '(max-width: 639px)'
/** A phone on its side has its reply beside the page, where it takes no room from it. */
const REPLY_BESIDE = '(min-width: 640px) and (max-height: 500px)'
const STEPS = 8
/** What a reply is given on a page that is too full for any: its title and a line. The rest of it scrolls. */
const LEAST_SAID = 62
/** What the bar, the frame and a reply of one line take from a computer's window, where sizes.css does not say. */
const TAKEN = 374
/** More lines than this are a passage to read, so they are set as reading text is. */
const QUESTION_LINES = 6
const LEAST_PLANE = 200

const padded = (el: HTMLElement) => {
  const { paddingTop, paddingBottom } = getComputedStyle(el)
  return parseFloat(paddingTop) + parseFloat(paddingBottom)
}

/** The tallest reply, laid out unseen in the page's own stage (ReplyRuler): how much taller it makes the shelf. */
function measureReply(stage: HTMLElement) {
  const [silent, ...notes] = stage.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')
  if (!silent || !notes.length || matchMedia(REPLY_BESIDE).matches) return null
  return { silent: silent.offsetHeight, more: Math.max(...notes.map(note => note.offsetHeight)) - silent.offsetHeight, padding: padded(notes[0]!) }
}

function markLongQuestions(column: HTMLElement): void {
  const questions = [...column.querySelectorAll<HTMLElement>('.sx-page-prompt')]
  for (const question of questions) {
    if (question.hasAttribute('data-long')) delete question.dataset.long
  }
  const long = questions.map(question => question.clientHeight > parseFloat(getComputedStyle(question).lineHeight) * (QUESTION_LINES + 0.5))
  questions.forEach((question, i) => {
    if (long[i]) question.dataset.long = ''
  })
}

/** Gives what is in the page its size. Returns how tall a reply's words may be, or null when it has none. */
function fitPage(stage: HTMLElement, column: HTMLElement): number | null {
  const { style } = column
  const phone = matchMedia(PHONE).matches
  if (phone) markLongQuestions(column)
  stage.style.removeProperty('--kept')
  for (const name of ['--fit', '--taken', '--plane']) style.removeProperty(name)
  const reply = measureReply(stage)
  const plane = phone ? null : column.querySelector<SVGSVGElement>('.sx-plot-canvas')
  if (!phone && !reply && !plane) return null

  const note = stage.hasAttribute('data-said') ? stage.closest('.sx-lesson-frame')?.querySelector<HTMLElement>('.sx-lesson-shelf > .sx-lesson-note') : null
  /** The page's room while nothing is said, and what is left of it under the tallest reply. */
  const whole = stage.clientHeight - padded(stage) + (note && reply ? note.offsetHeight - reply.silent : 0)
  const room = whole - (reply?.more ?? 0)
  if (!phone && reply) {
    const usual = parseFloat(getComputedStyle(column).getPropertyValue('--taken')) || TAKEN
    style.setProperty('--taken', `${Math.max(usual, window.innerHeight - room)}px`)
  }
  style.setProperty('--drop', '0px')
  style.minHeight = '0'
  // Beside its question only what is written round the plane counts, and under it the whole page does.
  const figure = plane?.closest<HTMLElement>('.sx-plot-figure')
  const page = plane?.closest<HTMLElement>('.sx-plot-page')
  const beside = page && getComputedStyle(page).display === 'grid'
  const leftAt = (step: number) => {
    style.setProperty('--fit', String(step))
    if (plane && figure) {
      const rest = (beside ? column.offsetHeight - page.offsetHeight + figure.offsetHeight : column.offsetHeight) - plane.getBoundingClientRect().height
      style.setProperty('--plane', `${Math.max(LEAST_PLANE, Math.floor(room - rest))}px`)
    }
    return room - column.offsetHeight
  }
  let step = STEPS
  let left = leftAt(STEPS)
  if (left < 0) {
    let lo = 0
    let hi = STEPS - 1
    step = 0
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (leftAt(mid) >= 0) {
        step = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    left = leftAt(step)
  }
  style.minHeight = ''
  style.setProperty('--drop', `${Math.max(0, Math.round(left))}px`)
  if (!reply) return null
  /** What the page itself leaves free. Less than the reply wants only where the page cannot get smaller. */
  const free = Math.max(0, reply.more + left)
  /** Keys that are checked have done their work, so a reply on a full page may lie over them and is never cut. */
  const over = phone && left < 0 ? Math.min(-left, column.querySelector<HTMLElement>('.sx-pad, .sx-tiles-tray')?.offsetHeight ?? 0) : 0
  stage.style.setProperty('--kept', `${Math.min(reply.more, free)}px`)
  return Math.max(LEAST_SAID, reply.silent + free + over - reply.padding)
}

export function useFittedPage(stage: RefObject<HTMLElement | null>, column: RefObject<HTMLElement | null>, stand: Stand): void {
  const now = useRef(stand)
  now.current = stand
  const again = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    const page = column.current
    const frame = stage.current
    if (!page || !frame || typeof matchMedia !== 'function' || typeof ResizeObserver === 'undefined') return
    let width = 0
    let height = 0
    let words: number | null = null
    /** The shelf is shared, so only the page being read says how tall its words may be. */
    const tell = () => {
      const shelf = frame.closest<HTMLElement>('.sx-lesson-frame')
      if (now.current !== 'here' || !shelf) return
      if (words === null) shelf.style.removeProperty('--said')
      else shelf.style.setProperty('--said', `${words}px`)
    }
    const fit = () => {
      width = window.innerWidth
      height = frame.offsetHeight
      words = fitPage(frame, page)
      tell()
    }
    fit()
    // Fonts, figures and code arrive late. Once anything is touched, the button too, the page keeps its sizes.
    const late = new ResizeObserver(fit)
    for (const part of page.querySelectorAll('.sx-lesson-page > *, .sx-lesson-page > * > *')) late.observe(part)
    for (const note of frame.querySelectorAll(':scope > .sx-lesson-ruler > *')) late.observe(note)
    const settle = () => { if (now.current !== 'ready') late.disconnect() }
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    window.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    // A page made ready for a window that has changed since is fitted once more.
    again.current = () => {
      if (window.innerWidth !== width || frame.offsetHeight !== height) fit()
      else tell()
    }
    return () => {
      late.disconnect()
      window.removeEventListener('pointerdown', settle, true)
      window.removeEventListener('keydown', settle, true)
      window.removeEventListener('resize', turned)
    }
  }, [stage, column])
  useLayoutEffect(() => { if (stand === 'here') again.current?.() }, [stand])
}
