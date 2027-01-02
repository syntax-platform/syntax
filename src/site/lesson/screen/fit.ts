// A page is as large as its room lets it be, and the tallest reply it can give has its place kept free from the start, so
// nothing moves when one comes. What is pressed and dragged is as large as it can be (--fit), and a picture then takes all
// that is left (--high). The question and what is under it are one group. On a computer it stands in the middle
// of the room (--over-group), worked out here and never again while the learner works, and a short page is set a step
// larger (data-roomy).
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Stand } from './LessonStage'
import type { QuestionSide } from '../../settings/settingsModel'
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
/** A program's output opens under it, over nothing else, and has room for at least five lines. */
const LEAST_OUTPUT = 236
const STEPS = 8
/** How many steps smaller a question may be (--less-asked, sizes.css). */
const ASKED = 4
/** Less than half a line: not worth a smaller question. */
const HARDLY = 12
/** A phone page that is too full at its least size is drawn together this much further (--tight). */
const TIGHT = 10
/** A computer's window this low has its picture beside the words, also where the page may scroll. */
const LOW = 640
/** A phone's page would rather scroll than show fewer lines of a program than this: a question may name one of them. */
const LEAST_LINES = 7
/** Answers under each other on a phone are as tall as the page has room for, up to this. */
const ANSWER_MOST = 84
/** How much larger a question over them may be (--more-asked), over how many lines at most, and from where on its short
 *  answers are larger too. An answer is never as large as what was asked. */
const MORE_ASKED = [5, 4, 3, 2]
const MORE_LINES = 3
const LARGER_ANSWERS = 3
const CODE_AIR = 10
/** A phone's page that is read and then answered is never drawn together more than this. It keeps its air and scrolls, and
 *  an arrow leads down (LessonScreen). EASY is as full as it may look, LONG the size of one that scrolls. */
const ANSWERED_UNDER = '.sx-page-choices, .sx-pad, .sx-code-edit'
/** A program that is shown, with its output under it. */
const PROGRAM = '.sx-run'
/** What is handled while it is watched stays in one view, and what gives up lines of its own does that first. */
const WATCHED = '.sx-plot-sliders, .sx-see-stage, .sx-see-one, .sx-console, .sx-passage-quote'
const EASY = 2
const LONG = 4
/** What a page that is only a little too tall gives up, so that its last answer is in view and it need not scroll. */
const DRAWN_IN = [EASY, 0, -2, -4]
/** Keys are all there or they are no keys, so over them it gives up everything it has. */
const DRAWN_KEYS = [...DRAWN_IN, -7, -TIGHT]
/** The air under it there. A page that is too tall by no more than this gives it up, and does not scroll. */
const LAST_AIR = 14
/** How tall a graph is there. */
const LONG_GRAPH = 290
/** The least of a graph over keys. */
const KEYS_GRAPH = 132
/** What a page gives up so that the answers under its graph are in view, one after the other: its air, its size (--fit,
 *  --tight) and the height of the graph, which at last is as low as one over keys. */
const OVER_ANSWERS = [['airy', EASY, 250], ['', EASY, 200], ['', 0, 180], ['keyed', -2, 160], ['keyed', -6, 140], ['keyed', -TIGHT, KEYS_GRAPH]] as const
/** A phone with its browser's bars is this low. There the graph gets every line a reply leaves over (plot.css). */
const LOW_PHONE = 660
/** A letter of maths makes its line this much taller. */
const MATHS = 6
/** A graph that a lesson goes on with. */
const STILL = '.sx-plot-page .sx-plot[data-quiet]'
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
 *  `more` the learner goes on trying, and after `ended` there is nothing left to change. A lesson about one graph keeps that
 *  graph where it is from page to page, so there each reply is taken to be as long as one can be before it is cut. */
function measureReply(stage: HTMLElement, column: HTMLElement) {
  const [silent, ...notes] = stage.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')
  if (!silent || !notes.length || matchMedia(REPLY_BESIDE).matches) return null
  const still = !(matchMedia(PHONE).matches && window.innerHeight < LOW_PHONE) && column.querySelector(STILL) !== null
  const heightOf = (note: HTMLElement) => {
    const body = still ? note.querySelector<HTMLElement>('.sx-lesson-said-body') : null
    if (!body) return note.offsetHeight
    const lines = parseInt(getComputedStyle(note).getPropertyValue('--lines')) || 2
    return Math.round(note.getBoundingClientRect().height - body.getBoundingClientRect().height + lines * parseFloat(getComputedStyle(body).lineHeight)) + MATHS
  }
  const tallest = (ends: boolean) => Math.max(0, ...notes.filter(note => still || (note.dataset.tone !== 'wrong') === ends).map(note => heightOf(note) - silent.offsetHeight))
  return { silent: silent.offsetHeight, more: tallest(false), ended: tallest(true) }
}

/** Gives what is in the page its size. */
function fitPage(stage: HTMLElement, column: HTMLElement, beside = false, lines = 0): void {
  column.toggleAttribute('data-beside', beside)
  if (lines) column.setAttribute('data-full', String(lines))
  else column.removeAttribute('data-full')
  column.style.setProperty('--lines', String(lines))
  column.removeAttribute('data-roomy')
  column.removeAttribute('data-airy')
  column.toggleAttribute('data-keyed', column.querySelector('.sx-pad') !== null)
  // A workspace is as tall as its stage, and its own parts scroll.
  if (column.querySelector('.sx-work')) return
  const { style } = column
  const phone = matchMedia(PHONE).matches
  stage.style.removeProperty('--kept')
  for (const name of ['--fit', '--tight', '--taken', '--high', '--over-group', '--under-program', '--code-most', '--too-much', '--less-asked', '--more-asked', '--last-air', '--answer-row', '--answer-large', '--answer-rows']) style.removeProperty(name)
  const measured = measureReply(stage, column)
  // Before anything can be checked there is no reply to keep a place for.
  const reply = measured && column.querySelector('[data-unasked]') ? { ...measured, more: 0, ended: 0 } : measured
  const note = stage.hasAttribute('data-said') ? stage.closest('.sx-lesson-frame')?.querySelector<HTMLElement>('.sx-lesson-shelf > .sx-lesson-note') : null
  /** The page's room while nothing is said, and what is left of it under the tallest reply. */
  const whole = stage.clientHeight - padded(stage) + (note && reply ? note.offsetHeight - reply.silent : 0)
  /** Sliders have done their work once the page is over, and the last reply may lie over them. */
  const done = phone ? column.querySelector<HTMLElement>(OVER_WITH) : null
  /** A page that is fitted again once it is over (fitAgain) keeps no room for the last reply before that. */
  const refits = column.querySelector<HTMLElement>('[data-refits]')?.dataset.refits
  /** Over, it has its last reply under it, and needs room for no other. */
  const last = refits === 'over' && note && reply ? note.offsetHeight - reply.silent : null
  // A hint may be taller than any reply. The picture gives it its room, so that the question stays in sight.
  if (refits === 'hint' && note && reply) reply.more = Math.max(reply.more, note.offsetHeight - reply.silent)
  const roomNow = () => whole - (last ?? (reply ? Math.max(reply.more, refits ? 0 : reply.ended - (done?.offsetHeight ?? 0)) : 0))
  if (!phone && reply) {
    const usual = parseFloat(getComputedStyle(column).getPropertyValue('--taken')) || TAKEN
    style.setProperty('--taken', `${Math.max(usual, window.innerHeight - roomNow())}px`)
  }
  const seen = column.querySelector<HTMLElement>('.sx-lesson-view')
  /** One that takes the height it is given. A line that lies has its own. */
  const view = seen?.dataset.low === 'lies' ? null : seen
  /** On a phone a picture gets the place of the reply, which lies over the used keys under it. */
  const used = phone && (seen || column.querySelector('.sx-page-read, .sx-run, .sx-order > .sx-code-room, .sx-clues')) ? column.querySelector<HTMLElement>(USED) : null
  const leftNow = () => Math.min(whole, roomNow() + (used ? coverable(used) : 0)) - column.offsetHeight
  const asks = (less: number) => style.setProperty('--less-asked', String(less))
  const leftAt = (step: number) => {
    style.setProperty('--fit', String(Math.max(0, step)))
    if (phone) style.setProperty('--tight', String(Math.max(0, -step)))
    return leftNow()
  }
  let step = STEPS
  let left = 0
  const search = () => {
    step = STEPS
    left = leftAt(STEPS)
    if (left >= 0) return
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
  const stack = phone && !view ? column.querySelector<HTMLElement>('.sx-page-choices[data-fills]') : null
  if (stack) stack.dataset.in = '1'
  asks(0)
  search()
  // On the lowest phones short answers stand side by side after all, before a reply would push the question away.
  if (left < 0 && stack?.dataset.across) {
    stack.dataset.in = stack.dataset.across
    search()
  }
  // One answer of three lines makes them all as tall. That air goes before the page is drawn together.
  const pressed = phone ? column.querySelector<HTMLElement>('.sx-page-choices[data-in=\'1\']') : null
  if (step < EASY && pressed) {
    style.setProperty('--answer-rows', 'auto')
    search()
  }
  /** Code that is written grows as far as the page has room for, and then scrolls in its box. The rest is the reply's. */
  const finish = () => {
    const code = phone ? column.querySelector<HTMLElement>('.sx-code-editor') : null
    if (code) {
      const line = parseFloat(getComputedStyle(code.querySelector('.cm-scroller') ?? code).lineHeight) || 26
      const rows = Math.max(LEAST_LINES, Math.floor((code.offsetHeight + leftNow() - CODE_AIR) / line))
      // Half a line more says that the rest is under it.
      if (rows * line + 2 * CODE_AIR < code.scrollHeight) style.setProperty('--code-most', `${(rows + 0.5) * line + CODE_AIR}px`)
    }
    if (!reply) return
    const spare = Math.max(0, whole - column.offsetHeight)
    stage.style.setProperty('--kept', `${Math.min(Math.max(reply.more, reply.ended), spare)}px`)
  }
  const graph = phone ? column.querySelector('.sx-lesson-view > .sx-plot-picture') : null
  const keyed = graph !== null && column.querySelector('.sx-pad') !== null
  // Answers under words alone are drawn in a little before a reply would push the question out of sight.
  const easy = stack && !graph && left >= 0 ? DRAWN_IN.at(-1)! : EASY
  if (phone && (step < easy || (keyed && window.innerHeight < LOW_PHONE)) && column.querySelector(ANSWERED_UNDER) && !column.querySelector(WATCHED)) {
    column.setAttribute('data-airy', '')
    asks(0)
    const over = (size: number, high: number) => {
      leftAt(size)
      if (graph) style.setProperty('--high', `${high}px`)
      return column.offsetHeight - whole
    }
    const most = LONG_GRAPH
    // A graph over keys gives way to them, so that what is read, looked at and pressed is in one view.
    if (keyed) {
      column.removeAttribute('data-airy')
      for (let less = 0; less <= ASKED; less += 2) {
        asks(less)
        for (let size = 0; size >= -TIGHT; size -= 2) {
          if (over(size, KEYS_GRAPH) > 0) continue
          style.setProperty('--high', `${Math.min(most, KEYS_GRAPH + whole - column.offsetHeight)}px`)
          return finish()
        }
      }
      asks(0)
      column.removeAttribute('data-keyed')
      column.setAttribute('data-airy', '')
    }
    const fits = graph ? OVER_ANSWERS.some(([as, size, high]) => {
      column.toggleAttribute('data-airy', as === 'airy')
      column.toggleAttribute('data-keyed', as === 'keyed')
      return over(size, high) <= 0
    }) : over(EASY, 0) <= 0 || (column.querySelector('.sx-pad') ? DRAWN_KEYS : DRAWN_IN).some((size, at, all) => {
      column.toggleAttribute('data-airy', false)
      for (let less = 0; less <= (all === DRAWN_KEYS && at === all.length - 1 ? ASKED : 0); less++) {
        asks(less)
        if (over(size, 0) <= 0) return true
      }
      asks(0)
      return false
    })
    if (!fits) {
      column.setAttribute('data-airy', '')
      column.removeAttribute('data-keyed')
      const more = over(LONG, most)
      if (more > 0 && more <= LAST_AIR) style.setProperty('--last-air', `${LAST_AIR - more}px`)
    } else if (graph) style.setProperty('--high', `${Math.min(most, Math.floor(graph.parentElement!.offsetHeight + whole - column.offsetHeight))}px`)
    return finish()
  }
  // Drawn together and still too tall: a phone's page quotes less of its
  // passage and then of its long answers, and what stands has its number and its name on one line.
  if (left < 0 && lines !== 1 && phone && column.querySelector('.sx-passage-quote, .sx-see-stage, .sx-see-one')) return fitPage(stage, column, false, lines ? lines - 1 : 3)
  // Room that is only kept for a longer note is no reason to scroll.
  if (left < 0 && column.querySelector('.sx-code-spare')) {
    style.setProperty('--too-much', `${-left}px`)
    left = leftNow()
  }
  const asked = column.querySelector<HTMLElement>('.sx-question')
  // The question is the last to get smaller, so that the tallest reply has its place. What that frees goes back to its work.
  if (left < 0 && asked) {
    const fits = (enough: () => boolean) => {
      for (let less = 0; less <= ASKED; less++) {
        asks(less)
        if (enough()) return true
      }
      return false
    }
    if (fits(() => leftNow() >= 0)) search()
    else {
      // Nothing makes room for the tallest reply. A shorter one gets all it can, but not for a few pixels of a short question.
      const least = column.offsetHeight
      if (!fits(() => column.offsetHeight <= Math.min(whole, least + HARDLY))) asks(ASKED)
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
  // A last word alone on a line of the question costs a phone's small picture a whole line of its height.
  const high = left > 0 && view ? grow(view) : null
  if (view && high !== null && high < SMALL_PICTURE && phone && asked) {
    const now = Number(style.getPropertyValue('--less-asked'))
    const rows = linesOf(asked)
    let less = now
    while (less < ASKED && linesOf(asked) === rows) asks(++less)
    if (linesOf(asked) === rows || grow(view) < high + HARDLY) {
      asks(now)
      grow(view)
    }
  }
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
  // A program stands beside what is asked about it. Another page is one column while its picture is large enough to be the
  // question. Else the picture gets the whole height, beside the words.
  const picture = column.querySelector<HTMLElement>('.sx-one > :is(.sx-lesson-view:not([data-low]), .sx-page-figure), .sx-lesson-group > .sx-page-read')
  if (!beside && !scrolls && picture && matchMedia(WIDE).matches && (left < 0 || picture.querySelector(PROGRAM) || (picture === view && view.offsetHeight < LEAST_PICTURE))) return fitPage(stage, column, true)
  if (step === STEPS && (asked || column.querySelector('[data-brief]')) && !view && !column.querySelector('.sx-page-figure')) {
    column.setAttribute('data-roomy', '')
    if (leftNow() < 0) column.removeAttribute('data-roomy')
  }
  // Of all the room between the bar and the button, less what the stage keeps over it. Where the tallest reply would reach
  // the group it stands that much higher, so that none has to move it. A thumb's page starts at the top.
  const free = phone && !stage.classList.contains('sx-lesson-stage-end') ? 0 : Math.min((whole + padded(stage) - column.offsetHeight) / 2 - parseFloat(getComputedStyle(stage).paddingTop), roomNow() - column.offsetHeight)
  const program = beside ? column.querySelector<HTMLElement>(PROGRAM) : null
  const end = program ? program.getBoundingClientRect().bottom - column.getBoundingClientRect().top : 0
  const over = Math.floor(Math.max(0, program ? Math.min(free, roomNow() - end - LEAST_OUTPUT) : free))
  if (over) style.setProperty('--over-group', `${over}px`)
  if (program) style.setProperty('--under-program', `${Math.floor(roomNow() - end - over)}px`)
  // The question gets what room is left first, and short answers after it. Where they were drawn together, they get it all.
  if (stack) {
    const more = step >= 0 && asked && style.getPropertyValue('--less-asked') === '0' ? MORE_ASKED.find(size => {
      style.setProperty('--more-asked', String(size))
      return leftNow() >= 0 && linesOf(asked) <= MORE_LINES
    }) ?? 0 : 0
    style.setProperty('--more-asked', String(more))
    if (more >= LARGER_ANSWERS) style.setProperty('--answer-large', '1.17')
    if (leftNow() < 0) style.removeProperty('--answer-large')
    // One of three lines makes them all as tall, but not at the cost of a reply.
    if (leftNow() < 0) style.setProperty('--answer-rows', 'auto')
  }
  const spareNow = stack ? leftNow() : 0
  if (stack && spareNow > 0) {
    const row = (stack.firstElementChild as HTMLElement).offsetHeight
    style.setProperty('--answer-row', `${Math.floor(Math.max(row, Math.min(ANSWER_MOST, row + spareNow / Math.ceil(stack.childElementCount / Number(stack.dataset.in)))))}px`)
  }
  finish()
}

/** What the page being read can do with its question: stand at every side of its picture, at each but on top of it, or why
 *  it stays where it is. */
export type Sides = 'all' | 'beside' | 'narrow' | 'code' | 'already' | 'none'

/** A picture, or what is a picture itself: a graph, a circuit, a scene. */
const PICTURE = '.sx-lesson-view:not([data-low=\'lies\']), .sx-gates, .sx-see-stage, .sx-see-one, .sx-circuit, .sx-scene, .sx-clues > .sx-tiles'
/** Code that is the work stays on the left. A program shown beside a question is a picture, so the question can stand on its left. */
const CODE = '.sx-gaps[data-code], .sx-order[data-code], [data-kind=\'read-code\'], .sx-prog-page, .sx-work'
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
  const marks = ['data-side', 'data-beside', 'data-full', 'data-roomy', 'data-airy', 'data-keyed'].map(name => [name, column.getAttribute(name)] as const)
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
function fitSides(stage: HTMLElement, column: HTMLElement, side: QuestionSide, tries = false): Sides {
  const as = (to: QuestionSide | null, beside = false) => {
    if (to) column.setAttribute('data-side', to)
    else column.removeAttribute('data-side')
    fitPage(stage, column, beside)
  }
  column.style.removeProperty('--today')
  as(null)
  const wide = matchMedia(WIDE).matches
  if (column.querySelector(HAVE_IT)) return wide ? 'already' : 'narrow'
  const picture = column.querySelector<HTMLElement>(PICTURE) ?? column.querySelector<HTMLElement>('.sx-one > .sx-page-figure, .sx-lesson-group > .sx-page-read'), asked = column.querySelector<HTMLElement>('.sx-question')
  const code = column.querySelector(CODE) !== null
  if (!wide) return 'narrow'
  // What is only read has nothing to choose, and its words are on the side where a question would be.
  if (!code && picture && !asked && !stage.hasAttribute('data-beside') && side === 'left') as('left')
  if (code || !picture || !asked || stage.hasAttribute('data-beside')) return code ? 'code' : 'none'
  const fit = () => Number(column.style.getPropertyValue('--fit'))
  const today = { width: picture.offsetWidth, height: picture.offsetHeight, fit: fit() }
  const back = keep(stage, column)
  if (picture.getBoundingClientRect().right <= asked.getBoundingClientRect().left) {
    let sides: Sides = 'beside'
    if (side === 'top' || tries) {
      as('top')
      if (!column.hasAttribute('data-beside') && stage.scrollHeight <= stage.clientHeight && picture.offsetHeight >= LEAST_PICTURE && fit() >= today.fit) sides = 'all'
      if (side === 'top' && sides === 'all') return sides
      back()
    }
    if (side === 'left') as('left')
    return sides
  }
  const flows = picture.matches(FLOWS)
  /** Over the board it would have to scroll, so its question stays beside it. */
  const tooTall = flows && column.offsetHeight > stage.clientHeight - padded(stage)
  if (!flows) {
    const sizes = getComputedStyle(column)
    const needs = today.width + parseFloat(sizes.getPropertyValue('--beside')) + parseFloat(sizes.getPropertyValue('--lesson-aside'))
    if (needs > column.parentElement!.clientWidth - paddedAcross(stage)) return 'narrow'
  }
  if (side === 'top' && !tooTall && !tries) return 'all'
  if (!flows) column.style.setProperty('--today', `${today.width}px`)
  as(side === 'right' ? 'right' : 'left', true)
  const keeps = (flows || (picture.offsetWidth >= today.width - 1 && picture.offsetHeight >= today.height - 1)) && fit() >= today.fit
  if (keeps && (side !== 'top' || tooTall)) return tooTall ? 'beside' : 'all'
  back()
  return keeps ? 'all' : 'narrow'
}

/** Fits a page for as long as it stands. `side` is where its question is wanted, and `onSides` is given the way to ask
 *  what the page being read can do: it is tried out there and then, and the page is as it was. */
export function useFittedPage(stage: RefObject<HTMLElement | null>, column: RefObject<HTMLElement | null>, stand: Stand, side: QuestionSide = 'top', onSides?: (ask: () => Sides) => void): void {
  const now = useRef(stand)
  now.current = stand
  const again = useRef<(() => void) | null>(null)
  const refit = useRef<(() => void) | null>(null)
  const wants = useRef(side)
  const hear = useRef(onSides)
  hear.current = onSides
  useLayoutEffect(() => {
    const page = column.current
    const frame = stage.current
    if (!page || !frame || typeof matchMedia !== 'function' || typeof ResizeObserver === 'undefined') return
    let width = 0
    let height = 0
    const parts = [...page.querySelectorAll<HTMLElement>('.sx-lesson-page > *, .sx-lesson-page > * > *'), ...frame.querySelectorAll<HTMLElement>(':scope > .sx-lesson-ruler > *')]
    const sizes = () => parts.map(part => `${part.offsetWidth} ${part.offsetHeight}`).join()
    /** What the last fitting left. */
    let left = ''
    const ask = () => {
      const back = keep(frame, page)
      const sides = fitSides(frame, page, wants.current, true)
      back()
      return sides
    }
    const tell = () => { if (now.current === 'here') hear.current?.(ask) }
    const fit = () => {
      width = window.innerWidth
      height = frame.offsetHeight
      fitSides(frame, page, wants.current)
      left = sizes()
      tell()
    }
    refit.current = fit
    // Before the page is painted, but after its long answers have been cut (LongAnswers), which is another drawing.
    queueMicrotask(() => { if (page.isConnected && !width) fit() })
    // Fonts, figures and code arrive late. Fitting changes the very parts that are watched, so it waits for the next frame
    // and never answers its own change. Once anything is touched, the button too, the page keeps its sizes.
    let next = 0
    const late = new ResizeObserver(() => { next ||= requestAnimationFrame(() => { next = 0; if (sizes() !== left) fit() }) })
    for (const part of parts) late.observe(part)
    const still = () => { late.disconnect(); cancelAnimationFrame(next); next = 0 }
    const settle = () => { if (now.current !== 'ready') still() }
    // A keyboard changes only the height, and must not make the page under it smaller.
    const turned = () => { if (window.innerWidth !== width || !document.activeElement?.closest('input, textarea, [contenteditable="true"]')) fit() }
    window.addEventListener('pointerdown', settle, true)
    window.addEventListener('keydown', settle, true)
    window.addEventListener('resize', turned)
    page.addEventListener(REFIT, fit)
    // A page made ready for a window that has changed since is fitted once more.
    again.current = () => {
      if (!width) return
      if (window.innerWidth !== width || frame.offsetHeight !== height) fit()
      else tell()
    }
    return () => {
      still()
      window.removeEventListener('pointerdown', settle, true)
      window.removeEventListener('keydown', settle, true)
      window.removeEventListener('resize', turned)
      page.removeEventListener(REFIT, fit)
    }
  }, [stage, column])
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
