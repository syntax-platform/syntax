// A page is as large as its room lets it be, and the tallest reply it can give has its place kept free from the start, so
// nothing moves when one comes. What is pressed and dragged is as large as it can be (--fit), and a picture then takes all
// that is left (--high). The question and what is under it are one group. On a computer it stands a little above the middle
// of the room (--over-group), worked out here and never again while the learner works, and a short page is set a step
// larger (data-roomy).
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Stand } from './LessonStage'
import type { QuestionSide } from '../../settings/settingsModel'
import { whenIdle, type Spare } from '../../core/whenIdle'
import { useUnhurried } from '../../shell/behind'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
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
/** On a phone a picture under this height is worth a smaller question, where that saves a line. */
const SMALL_PICTURE = 260
/** The share of the free room that stands over the group: a little less than under it. */
const OVER = 0.42
const STEPS = 8
/** How many steps smaller a question may be (--less-asked, sizes.css). */
const ASKED = 4
/** Less than half a line: not worth a smaller question. */
const HARDLY = 12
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

const paddedAcross = (el: HTMLElement) => {
  const { paddingLeft, paddingRight } = getComputedStyle(el)
  return parseFloat(paddingLeft) + parseFloat(paddingRight)
}

/** How many lines of words a question has. */
const linesOf = (asked: HTMLElement) =>
  [...asked.querySelectorAll<HTMLElement>('.sx-page-prompt')].reduce((lines, words) => lines + Math.round(words.offsetHeight / parseFloat(getComputedStyle(words).lineHeight)), 0)

/** The tallest replies, laid out unseen in the page's own stage (ReplyRuler): how much taller each makes the shelf. After
 *  `more` the learner goes on trying, and after `ended` there is nothing left to change. */
function measureReply(stage: HTMLElement) {
  const [silent, ...notes] = stage.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')
  if (!silent || !notes.length || matchMedia(REPLY_BESIDE).matches) return null
  const tallest = (ends: boolean) => Math.max(0, ...notes.filter(note => (note.dataset.tone !== 'wrong') === ends).map(note => note.offsetHeight - silent.offsetHeight))
  return { silent: silent.offsetHeight, more: tallest(false), ended: tallest(true), padding: padded(notes[0]!) }
}

/** How tall a reply's words may be while the learner goes on, and once the page is over. */
interface Said { more: number; ended: number }

/** Fitting is many tries, each a whole layout of the page. It can stop after any of them, so while nobody waits for it
 *  a quiet moment takes only as many as it has time for (`Unhurried`). */
type Tries<T> = Generator<void, T>
function atOnce<T>(tries: Tries<T>): T {
  for (;;) {
    const next = tries.next()
    if (next.done) return next.value
  }
}

/** Gives what is in the page its size. Returns the room of its replies, or null when it has none. */
function* fitPage(stage: HTMLElement, column: HTMLElement, beside = false, lines = 0): Tries<Said | null> {
  column.toggleAttribute('data-beside', beside)
  if (lines) column.setAttribute('data-full', String(lines))
  else column.removeAttribute('data-full')
  column.style.setProperty('--lines', String(lines))
  column.removeAttribute('data-roomy')
  // A workspace is as tall as its stage, and its own parts scroll.
  if (column.querySelector('.sx-work')) return null
  const { style } = column
  const phone = matchMedia(PHONE).matches
  stage.style.removeProperty('--kept')
  for (const name of ['--fit', '--tight', '--taken', '--high', '--over-group', '--code-most', '--too-much', '--less-asked']) style.removeProperty(name)
  // Before anything can be checked there is no reply to keep a place for.
  const reply = column.querySelector('[data-unasked]') ? null : measureReply(stage)

  const note = stage.hasAttribute('data-said') ? stage.closest('.sx-lesson-frame')?.querySelector<HTMLElement>('.sx-lesson-shelf > .sx-lesson-note') : null
  /** The page's room while nothing is said, and what is left of it under the tallest reply. */
  const whole = stage.clientHeight - padded(stage) + (note && reply ? note.offsetHeight - reply.silent : 0)
  /** Sliders have done their work once the page is over, and the last reply may lie over them. */
  const done = phone ? column.querySelector<HTMLElement>(OVER_WITH) : null
  /** A page that is fitted again once it is over (fitAgain) keeps no room for the last reply before that. */
  const refits = column.querySelector('[data-refits]') !== null
  const roomNow = () => whole - (reply ? Math.max(reply.more, refits ? 0 : reply.ended - (done?.offsetHeight ?? 0)) : 0)
  if (!phone && reply) {
    const usual = parseFloat(getComputedStyle(column).getPropertyValue('--taken')) || TAKEN
    style.setProperty('--taken', `${Math.max(usual, window.innerHeight - roomNow())}px`)
  }
  const seen = column.querySelector<HTMLElement>('.sx-lesson-view')
  /** One that takes the height it is given. A line that lies has its own. */
  const view = seen?.dataset.low === 'lies' ? null : seen
  /** On a phone a picture gets the place of the reply, which lies over the used keys under it. */
  const used = phone && (seen || column.querySelector('.sx-page-read, .sx-code-edit, .sx-order > .sx-code-room, .sx-clues')) ? column.querySelector<HTMLElement>(USED) : null
  const leftNow = () => Math.min(whole, roomNow() + (used ? coverable(used) : 0)) - column.offsetHeight
  const asks = (less: number) => style.setProperty('--less-asked', String(less))
  const leftAt = (step: number) => {
    style.setProperty('--fit', String(Math.max(0, step)))
    if (phone) style.setProperty('--tight', String(Math.max(0, -step)))
    return leftNow()
  }
  yield
  let step = STEPS
  let left = 0
  const search = function* (): Tries<void> {
    step = STEPS
    left = leftAt(STEPS)
    if (left >= 0) return
    let lo = phone ? -TIGHT : 0
    let hi = STEPS - 1
    step = lo
    while (lo <= hi) {
      yield
      const mid = (lo + hi) >> 1
      if (leftAt(mid) >= 0) {
        step = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    yield
    left = leftAt(step)
  }
  asks(0)
  yield* search()
  yield
  // Drawn together and still too tall: what a program prints goes into the bar over it, a phone's page quotes less of its
  // passage and then of its long answers, and what stands has its number and its name on one line.
  if (left < 0 && lines !== 1 && phone && column.querySelector('.sx-console, .sx-passage-quote, .sx-see-stage, .sx-see-one')) return yield* fitPage(stage, column, false, lines ? lines - 1 : 3)
  // Room that is only kept for a longer note is no reason to scroll.
  if (left < 0 && column.querySelector('.sx-code-spare')) {
    style.setProperty('--too-much', `${-left}px`)
    left = leftNow()
  }
  const asked = column.querySelector<HTMLElement>('.sx-question')
  // The question is the last to get smaller, so that the tallest reply has its place. What that frees goes back to its work.
  if (left < 0 && asked) {
    const fits = function* (enough: () => boolean): Tries<boolean> {
      for (let less = 0; less <= ASKED; less++) {
        asks(less)
        if (enough()) return true
        yield
      }
      return false
    }
    if (yield* fits(() => leftNow() >= 0)) yield* search()
    else {
      // Nothing makes room for the tallest reply. A shorter one gets all it can, but not for a few pixels of a short question.
      const least = column.offsetHeight
      if (!(yield* fits(() => column.offsetHeight <= Math.min(whole, least + HARDLY)))) asks(ASKED)
    }
  }
  /** The picture takes what is left: as tall as it may be, and then less by what is too much. */
  const grow = (picture: HTMLElement) => {
    style.setProperty('--high', `${roomNow()}px`)
    left = leftNow()
    if (left < 0) {
      style.setProperty('--high', `${Math.floor(picture.offsetHeight + left)}px`)
      left = leftNow()
    }
    return picture.offsetHeight
  }
  yield
  // A last word alone on a line of the question costs a phone's small picture a whole line of its height.
  const high = left > 0 && view ? grow(view) : null
  if (view && high !== null && high < SMALL_PICTURE && phone && asked) {
    const now = Number(style.getPropertyValue('--less-asked'))
    const rows = linesOf(asked)
    let less = now
    while (less < ASKED && linesOf(asked) === rows) {
      yield
      asks(++less)
    }
    yield
    if (linesOf(asked) === rows || grow(view) < high + HARDLY) {
      asks(now)
      grow(view)
    }
  }
  yield
  // A page that may scroll (`data-scrolls`) stands upright as large as it can without it, and its reply is whole.
  const scrolls = !phone && window.innerHeight > LOW && column.querySelector('[data-scrolls]') !== null
  if (scrolls && (left < 0 || (view && view.offsetHeight < SMALLEST))) {
    asks(0)
    step = STEPS
    while (step > 0 && (leftAt(step), column.offsetHeight > whole)) step--
    leftAt(step)
    if (view) style.setProperty('--high', `${UPRIGHT}px`)
    left = leftNow()
  }
  // One column while its picture is large enough to be the question. Else the picture gets the whole height, beside the words.
  const picture = column.querySelector<HTMLElement>('.sx-one > :is(.sx-lesson-view:not([data-low]), .sx-page-figure), .sx-lesson-group > .sx-page-read')
  if (!beside && !scrolls && picture && matchMedia(WIDE).matches && (left < 0 || (picture === view && view.offsetHeight < LEAST_PICTURE))) return yield* fitPage(stage, column, true)
  yield
  if (step === STEPS && asked && !view && !column.querySelector('.sx-page-figure')) {
    column.setAttribute('data-roomy', '')
    if (leftNow() < 0) column.removeAttribute('data-roomy')
  }
  // Of all the room between the bar and the button, less what the stage keeps over it. Where the tallest reply would reach
  // the group it stands that much higher, so that none has to move it. A thumb's page starts at the top.
  const free = phone && !stage.classList.contains('sx-lesson-stage-end') ? 0 : Math.min((whole + padded(stage) - column.offsetHeight) * OVER - parseFloat(getComputedStyle(stage).paddingTop), roomNow() - column.offsetHeight)
  if (free > 0) style.setProperty('--over-group', `${Math.floor(free)}px`)
  yield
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

/** What the page being read can do with its question: stand at every side of its picture, at each but on top of it, or why
 *  it stays where it is. */
export type Sides = 'all' | 'beside' | 'narrow' | 'code' | 'already' | 'none'

/** A picture, or what is a picture itself: a graph, a circuit, a scene. */
const PICTURE = '.sx-lesson-view:not([data-low=\'lies\']), .sx-gates, .sx-see-stage, .sx-see-one, .sx-circuit, .sx-scene, .sx-clues > .sx-tiles'
/** The owner reads code at the left, so it never changes its side. */
const CODE = '.sx-page-read, .sx-page-figure, .sx-console, .sx-gaps[data-code], .sx-order[data-code], [data-kind=\'read-code\'], .sx-prog-page, .sx-work'
/** Pages that have their question at the left of the work on every wide screen. */
const HAVE_IT = '.sx-code-write'
/** A board of pieces takes the width it is given, and only its pieces must stay as large as they are. */
const FLOWS = '.sx-clues > .sx-tiles'

const REFIT = 'sx-refit'
/** Fits the page again after the learner opened or closed a part of it. Nothing else may: a page never moves by itself. */
export const fitAgain = (from: Element | null) => from?.dispatchEvent(new CustomEvent(REFIT, { bubbles: true }))

/** What a page looks like now, to go back to without fitting it once more. */
function keep(stage: HTMLElement, column: HTMLElement): () => void {
  const style = column.style.cssText
  const marks = ['data-side', 'data-beside', 'data-full', 'data-roomy'].map(name => [name, column.getAttribute(name)] as const)
  const kept = stage.style.getPropertyValue('--kept')
  const at = stage.scrollTop
  return () => {
    column.style.cssText = style
    for (const [name, value] of marks) {
      if (value === null) column.removeAttribute(name)
      else column.setAttribute(name, value)
    }
    if (kept) stage.style.setProperty('--kept', kept)
    else stage.style.removeProperty('--kept')
    stage.scrollTop = at
  }
}

/** Fits the page with its question on the side that is asked for. A page that is one column by itself gets a second one only
 *  where its picture and its answers stay as large as they are, and one that is two goes under its question only where all
 *  of it fits with a picture that is still large enough to be the question. Every try is one more fitting, so what only the
 *  menu wants to know (`tries`) is left out while a page opens. */
function* fitSides(stage: HTMLElement, column: HTMLElement, side: QuestionSide, tries = false): Tries<{ said: Said | null; sides: Sides }> {
  const as = (to: QuestionSide | null, beside = false) => {
    if (to) column.setAttribute('data-side', to)
    else column.removeAttribute('data-side')
    return fitPage(stage, column, beside)
  }
  column.style.removeProperty('--today')
  const said = yield* as(null)
  const wide = matchMedia(WIDE).matches
  if (column.querySelector(HAVE_IT)) return { said, sides: wide ? 'already' : 'narrow' }
  const picture = column.querySelector<HTMLElement>(PICTURE), asked = column.querySelector<HTMLElement>('.sx-question')
  const code = column.querySelector(CODE) !== null
  if (!wide) return { said, sides: 'narrow' }
  if (code || !picture || !asked || stage.hasAttribute('data-beside')) return { said, sides: code ? 'code' : 'none' }
  const fit = () => Number(column.style.getPropertyValue('--fit'))
  const today = { width: picture.offsetWidth, height: picture.offsetHeight, fit: fit() }
  const back = keep(stage, column)
  if (picture.getBoundingClientRect().right <= asked.getBoundingClientRect().left) {
    let sides: Sides = 'beside'
    if (side === 'top' || tries) {
      const over = yield* as('top')
      if (!column.hasAttribute('data-beside') && stage.scrollHeight <= stage.clientHeight && picture.offsetHeight >= LEAST_PICTURE && fit() >= today.fit) sides = 'all'
      if (side === 'top' && sides === 'all') return { said: over, sides }
      back()
    }
    return { said: side === 'left' ? yield* as('left') : said, sides }
  }
  const flows = picture.matches(FLOWS)
  /** Over the board it would have to scroll, so its question stays beside it. */
  const tooTall = flows && column.offsetHeight > stage.clientHeight - padded(stage)
  if (!flows) {
    const sizes = getComputedStyle(column)
    const needs = today.width + parseFloat(sizes.getPropertyValue('--beside')) + parseFloat(sizes.getPropertyValue('--lesson-aside'))
    if (needs > column.parentElement!.clientWidth - paddedAcross(stage)) return { said, sides: 'narrow' }
  }
  if (side === 'top' && !tooTall && !tries) return { said, sides: 'all' }
  if (!flows) column.style.setProperty('--today', `${today.width}px`)
  const beside = yield* as(side === 'right' ? 'right' : 'left', true)
  const keeps = (flows || (picture.offsetWidth >= today.width - 1 && picture.offsetHeight >= today.height - 1)) && fit() >= today.fit
  if (keeps && (side !== 'top' || tooTall)) return { said: beside, sides: tooTall ? 'beside' : 'all' }
  back()
  return { said, sides: keeps ? 'all' : 'narrow' }
}

/** Fits a page for as long as it stands. `side` is where its question is wanted, and `onSides` is given the way to ask
 *  what the page being read can do: it is tried out there and then, and the page is as it was. */
export function useFittedPage(stage: RefObject<HTMLElement | null>, column: RefObject<HTMLElement | null>, stand: Stand, side: QuestionSide = 'top', onSides?: (ask: () => Sides) => void): void {
  const unhurried = useUnhurried()
  const now = useRef(stand)
  now.current = stand
  const again = useRef<(() => void) | null>(null)
  const refit = useRef<(() => void) | null>(null)
  const wants = useRef(side)
  const hear = useRef(onSides)
  hear.current = onSides
  /** How the page was last fitted, which stays true while it is out of sight. */
  const last = useRef({ width: 0, height: 0, words: null as Said | null, sizes: null as string | null })
  useLayoutEffect(() => {
    const page = column.current
    const frame = stage.current
    if (!page || !frame || typeof matchMedia !== 'function' || typeof ResizeObserver === 'undefined') return
    const fitted = last.current
    const ask = () => {
      const back = keep(frame, page)
      const { sides } = atOnce(fitSides(frame, page, wants.current, true))
      back()
      return sides
    }
    /** The shelf is shared, so only the page being read says how tall its words may be. */
    const tell = () => {
      const shelf = frame.closest('.sx-lesson-frame')?.querySelector<HTMLElement>(':scope > .sx-lesson-shelf')
      if (now.current !== 'here' || !shelf) return
      hear.current?.(ask)
      for (const [name, tall] of [['--said', fitted.words?.more], ['--said-ended', fitted.words?.ended]] as const) {
        if (tall === undefined) shelf.style.removeProperty(name)
        else shelf.style.setProperty(name, `${tall}px`)
      }
    }
    const parts = [...page.querySelectorAll<HTMLElement>('.sx-lesson-page > *, .sx-lesson-page > * > *'), ...frame.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')]
    const sizes = () => parts.map(part => `${part.offsetWidth ?? part.clientWidth} ${part.offsetHeight ?? part.clientHeight}`).join()
    const fits = () => fitted.sizes !== null && window.innerWidth === fitted.width && frame.offsetHeight === fitted.height
    let stop: (() => void) | null = null
    function* tries(): Tries<void> {
      fitted.sizes = null
      fitted.width = window.innerWidth
      fitted.height = frame!.offsetHeight
      fitted.words = (yield* fitSides(frame!, page!, wants.current)).said
      yield
      fitted.sizes = sizes()
      tell()
    }
    const fit = () => {
      stop?.()
      stop = null
      atOnce(tries())
    }
    /** What came late between two tries was not there for the first of them, so the page is fitted again until nothing does. */
    const fitUnhurried = (most = 3) => {
      const left = tries()
      let late = false
      let stood: string | null = null
      const next = (spare: Spare) => {
        if (stood !== null && stood !== sizes()) late = true
        for (let took = 0; ;) {
          const from = performance.now()
          if (left.next().done) break
          took = Math.max(took, performance.now() - from)
          if (spare() > took * 2) continue
          stood = sizes()
          return void (stop = whenIdle(next, 'ahead'))
        }
        stop = null
        if (late && most > 1) fitUnhurried(most - 1)
      }
      stop = whenIdle(next, 'ahead')
    }
    refit.current = fit
    const check = () => {
      if (stop || !page.isConnected || sizes() === fitted.sizes) return
      if (unhurried) fitUnhurried()
      else fit()
    }
    // Before the page is painted, but after its long answers have been cut (LongAnswers), which is another drawing.
    queueMicrotask(check)
    // Fonts, figures and code arrive late. Fitting changes the very parts that are watched, so it waits for the next frame
    // and never answers its own change. Once anything is touched, the button too, the page keeps its sizes.
    let next = 0
    const late = new ResizeObserver(() => { next ||= requestAnimationFrame(() => { next = 0; check() }) })
    for (const part of parts) late.observe(part)
    const still = () => { late.disconnect(); cancelAnimationFrame(next); next = 0 }
    const settle = () => { if (now.current !== 'ready') still() }
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== fitted.width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    window.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    page.addEventListener(REFIT, fit)
    // A page made ready for a window that has changed since is fitted once more.
    again.current = () => {
      if (fitted.sizes === null) return
      if (fits()) tell()
      else fit()
    }
    return () => {
      stop?.()
      still()
      window.removeEventListener('pointerdown', settle, true)
      window.removeEventListener('keydown', settle, true)
      window.removeEventListener('resize', turned)
      page.removeEventListener(REFIT, fit)
    }
  }, [stage, column, unhurried])
  useLayoutEffect(() => { if (stand === 'here') again.current?.() }, [stand])
  // The page stays as it is: only its sides are changed, so what is typed, chosen and focused is still there.
  useLayoutEffect(() => {
    if (wants.current === side) return
    wants.current = side
    const page = column.current
    const before = page?.dataset.side
    refit.current?.()
    if (page && now.current === 'here' && page.dataset.side !== before && !prefersReducedMotion()) page.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
  }, [side, column])
}
