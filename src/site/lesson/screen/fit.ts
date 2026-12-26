// A page is as large as its room lets it be, and the tallest reply it can give has its place kept free from the start, so
// nothing moves when one comes. What is pressed and dragged is as large as it can be (--fit), and a picture then takes all
// that is left (--high). The question stands at the same height on every page: what room is left goes under it, round what is
// handled (--over-group), and a short page is set a step larger (data-roomy).
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Stand } from './LessonStage'
import { coverable, OVER_WITH, USED } from './moves'

const PHONE = '(max-width: 639px)'
/** A phone on its side has its reply beside the page, where it takes no room from it. */
const REPLY_BESIDE = '(min-width: 640px) and (max-height: 500px)'
/** Room for a picture beside the words. */
const WIDE = '(min-width: 1000px) and (min-height: 501px)'
const LEAST_PICTURE = 240
/** A page may scroll once its picture would be lower than this, and then the picture is this tall. */
const SMALLEST = 160
const UPRIGHT = 320
/** On a phone a picture under this height is worth a slightly smaller question, where that saves a line. */
const SMALL_PICTURE = 260
const ONE_LINE = 20
/** The share of the free room that stands over what is handled: a little less than under it. */
const OVER = 0.42
/** A picture that is what is pressed stands in the middle. */
const HALF = 0.5
const STEPS = 8
/** A phone page that is too full at its least size is drawn together this much further (--tight). */
const TIGHT = 10
/** What a reply is given on a page that is too full for any: its title and two lines. The rest of it scrolls. */
const LEAST_SAID = 88
/** A computer's window this low has its picture beside the words, also where the page may scroll. */
const LOW = 640
const LEAST_LINES = 3
const CODE_AIR = 10
/** What the bar, the frame and a reply of one line take from a computer's window, where sizes.css does not say. */
const TAKEN = 374

const padded = (el: HTMLElement) => {
  const { paddingTop, paddingBottom } = getComputedStyle(el)
  return parseFloat(paddingTop) + parseFloat(paddingBottom)
}

/** The tallest replies, laid out unseen in the page's own stage (ReplyRuler): how much taller each makes the shelf. After
 *  `more` the learner goes on trying, and after `ended` there is nothing left to change. */
function measureReply(stage: HTMLElement) {
  const [silent, ...notes] = stage.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')
  if (!silent || !notes.length || matchMedia(REPLY_BESIDE).matches) return null
  const tallest = (ends: boolean) => Math.max(0, ...notes.filter(note => (note.dataset.tone !== 'wrong') === ends).map(note => note.offsetHeight - silent.offsetHeight))
  return { silent: silent.offsetHeight, more: tallest(false), ended: tallest(true), padding: padded(notes[0]!) }
}

/** Whether something large stands at the side of the question and not under it. */
function sideBySide(column: HTMLElement, asked: HTMLElement): boolean {
  const foot = asked.getBoundingClientRect().bottom - 1
  return [...column.querySelectorAll<HTMLElement>('.sx-question ~ *, .sx-question ~ * > *')].some(one => one.offsetHeight > 20 && one.getBoundingClientRect().top < foot)
}

/** How tall a reply's words may be while the learner goes on, and once the page is over. */
interface Said { more: number; ended: number }

/** Gives what is in the page its size. Returns the room of its replies, or null when it has none. */
function fitPage(stage: HTMLElement, column: HTMLElement, beside = false, lines = 0): Said | null {
  column.toggleAttribute('data-beside', beside)
  if (lines) column.setAttribute('data-full', String(lines))
  else column.removeAttribute('data-full')
  column.style.setProperty('--lines', String(lines))
  column.removeAttribute('data-roomy')
  const { style } = column
  const phone = matchMedia(PHONE).matches
  stage.style.removeProperty('--kept')
  for (const name of ['--fit', '--tight', '--taken', '--high', '--over-group', '--code-most']) style.removeProperty(name)
  const reply = measureReply(stage)

  const note = stage.hasAttribute('data-said') ? stage.closest('.sx-lesson-frame')?.querySelector<HTMLElement>('.sx-lesson-shelf > .sx-lesson-note') : null
  /** The page's room while nothing is said, and what is left of it under the tallest reply. */
  const whole = stage.clientHeight - padded(stage) + (note && reply ? note.offsetHeight - reply.silent : 0)
  /** Sliders have done their work once the page is over, and the last reply may lie over them. */
  const done = phone ? column.querySelector<HTMLElement>(OVER_WITH) : null
  const roomNow = () => whole - (reply ? Math.max(reply.more, reply.ended - (done?.offsetHeight ?? 0)) : 0)
  if (!phone && reply) {
    const usual = parseFloat(getComputedStyle(column).getPropertyValue('--taken')) || TAKEN
    style.setProperty('--taken', `${Math.max(usual, window.innerHeight - roomNow())}px`)
  }
  const seen = column.querySelector<HTMLElement>('.sx-lesson-view')
  /** One that takes the height it is given. A line that lies has its own. */
  const view = seen?.dataset.low === 'lies' ? null : seen
  /** On a phone a picture gets the place of the reply, which lies over the used keys under it. */
  const used = phone && (seen || column.querySelector('.sx-page-read, .sx-code-edit, .sx-order > .sx-code-room')) ? column.querySelector<HTMLElement>(USED) : null
  const leftNow = () => Math.min(whole, roomNow() + (used ? coverable(used) : 0)) - column.offsetHeight
  const leftAt = (step: number) => {
    style.setProperty('--fit', String(Math.max(0, step)))
    if (phone) style.setProperty('--tight', String(Math.max(0, -step)))
    return leftNow()
  }
  let step = STEPS
  let left = leftAt(STEPS)
  if (left < 0) {
    let lo = phone ? -TIGHT : 0
    let hi = STEPS - 1
    step = lo
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (leftAt(mid) >= 0) {
        step = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    left = leftAt(step)
  }
  // Drawn together and still too tall: what a program prints goes into the bar over it, a phone's page quotes less of its
  // passage and then of its long answers, and what stands has its number and its name on one line.
  if (left < 0 && lines !== 1 && column.querySelector(phone ? '.sx-console, .sx-passage-quote, .sx-see-stage' : '.sx-run > .sx-console')) return fitPage(stage, column, false, lines ? lines - 1 : 3)
  const asked = column.querySelector<HTMLElement>('.sx-question')
  // A last word alone on a line of the question costs a picture that is small already a whole line of its height.
  if (phone && view && asked && step >= 0 && view.offsetHeight + left < SMALL_PICTURE) {
    const lines = asked.offsetHeight
    let tight = 0
    do style.setProperty('--tight', String(++tight))
    while (tight < TIGHT && lines - asked.offsetHeight < ONE_LINE)
    if (lines - asked.offsetHeight < ONE_LINE) style.setProperty('--tight', '0')
    left = leftNow()
  }
  if (left > 0 && view) {
    // As tall as it may be, and then less by what is too much.
    style.setProperty('--high', `${roomNow()}px`)
    left = leftNow()
    if (left < 0) {
      style.setProperty('--high', `${Math.floor(view.offsetHeight + left)}px`)
      left = leftNow()
    }
  }
  // A page that may scroll (`data-scrolls`) stands upright at its full size, and its reply is whole.
  const scrolls = !phone && window.innerHeight > LOW && column.querySelector('[data-scrolls]') !== null
  if (scrolls && (left < 0 || (view && view.offsetHeight < SMALLEST))) {
    left = leftAt(STEPS)
    if (view) style.setProperty('--high', `${UPRIGHT}px`)
    left = leftNow()
  }
  // One column while its picture is large enough to be the question. Else the picture gets the whole height, beside the words.
  const picture = column.querySelector<HTMLElement>('.sx-one > :is(.sx-lesson-view:not([data-low]), .sx-page-figure), .sx-lesson-group > .sx-page-read')
  if (!beside && !scrolls && picture && matchMedia(WIDE).matches && (left < 0 || (picture === view && view.offsetHeight < LEAST_PICTURE))) return fitPage(stage, column, true)
  if (step === STEPS && asked && !view && !column.querySelector('.sx-page-figure')) {
    column.setAttribute('data-roomy', '')
    if (leftNow() < 0) column.removeAttribute('data-roomy')
  }
  const free = asked && sideBySide(column, asked) ? 0 : Math.min((whole - column.offsetHeight) * (column.querySelector('[data-placed]') ? HALF : OVER), roomNow() - column.offsetHeight)
  if (free > 0) style.setProperty('--over-group', `${Math.floor(free)}px`)
  // Code that is written grows as far as the page has room for, and then scrolls in its box.
  const code = phone ? column.querySelector<HTMLElement>('.sx-code-edit > :first-child') : null
  if (code) {
    const line = parseFloat(getComputedStyle(code.querySelector('.cm-scroller, .sx-code-body') ?? code).lineHeight) || 26
    const rows = Math.max(LEAST_LINES, Math.floor((code.offsetHeight + leftNow() - CODE_AIR) / line))
    style.setProperty('--code-most', `${rows * line + CODE_AIR}px`)
  }
  if (!reply) return null
  const spare = Math.max(0, whole - column.offsetHeight)
  const under = column.querySelector<HTMLElement>(USED)
  const over = under ? coverable(under) : 0
  /** Less than a reply wants only where the page cannot get smaller. */
  const words = (wants: number, covers: number) => Math.max(LEAST_SAID, reply.silent + Math.min(wants, spare + covers) - reply.padding)
  stage.style.setProperty('--kept', `${Math.min(Math.max(reply.more, reply.ended), spare)}px`)
  if (scrolls) return null
  return { more: words(reply.more, over), ended: words(reply.ended, over + (done?.offsetHeight ?? 0)) }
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
    let words: Said | null = null
    /** The shelf is shared, so only the page being read says how tall its words may be. */
    const tell = () => {
      const shelf = frame.closest('.sx-lesson-frame')?.querySelector<HTMLElement>(':scope > .sx-lesson-shelf')
      if (now.current !== 'here' || !shelf) return
      for (const [name, tall] of [['--said', words?.more], ['--said-ended', words?.ended]] as const) {
        if (tall === undefined) shelf.style.removeProperty(name)
        else shelf.style.setProperty(name, `${tall}px`)
      }
    }
    const parts = [...page.querySelectorAll<HTMLElement>('.sx-lesson-page > *, .sx-lesson-page > * > *'), ...frame.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')]
    const sizes = () => parts.map(part => `${part.offsetWidth ?? part.clientWidth} ${part.offsetHeight ?? part.clientHeight}`).join()
    let fitted: string | null = null
    const fit = () => {
      width = window.innerWidth
      height = frame.offsetHeight
      words = fitPage(frame, page)
      fitted = sizes()
      tell()
    }
    const check = () => { if (page.isConnected && sizes() !== fitted) fit() }
    // Before the page is painted, but after its long answers have been cut (LongAnswers), which is another drawing.
    queueMicrotask(check)
    // Fonts, figures and code arrive late. Once anything is touched, the button too, the page keeps its sizes.
    const late = new ResizeObserver(check)
    for (const part of parts) late.observe(part)
    const settle = () => { if (now.current !== 'ready') late.disconnect() }
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    window.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    // A page made ready for a window that has changed since is fitted once more.
    again.current = () => {
      if (fitted === null) return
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
