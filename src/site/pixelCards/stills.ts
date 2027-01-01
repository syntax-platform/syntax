import { whenIdle } from '../core/whenIdle'
import type { CourseCoverCourse } from '../components/CourseCover'
import { sceneForLesson } from './courseSceneMap'
import { paintedStill } from './live'
import { drawing, type Picture } from './picture'
import { isSculpted, shapeHere } from './sculpture'
import { STAGE_H, STAGE_W } from './stage'

/** The moment of its loop a picture stands still at: every scene is at its fullest here. */
export const STILL_AT = 1.2

/** Every picture's still moment, drawn once however often it is shown. About 28 KB each. */
const stills = new Map<string, ImageData>()

const keyOf = (picture: Picture) => JSON.stringify(picture)
function stillOf(picture: Picture): ImageData {
  const key = keyOf(picture)
  let image = stills.get(key)
  if (!image) stills.set(key, (image = drawing(picture).at(STILL_AT)))
  return image
}

/** Drawn one at a time beside the page (painter.worker.ts), so nothing pressed or scrolled ever waits for them. */
interface Job {
  picture: Picture
  put?: () => void
}
let waiting: Job[] = []
let busy = false
/** Safari has no idle moments to ask for, only pauses. */
const pause = () => new Promise<void>(resolve => { typeof requestIdleCallback === 'function' ? requestIdleCallback(() => resolve()) : window.setTimeout(resolve, 30) })

/** What some canvas waits for is drawn right through. What is only drawn ahead is one picture for each quiet moment. */
async function drawThem(quiet = false): Promise<void> {
  if (busy) return
  busy = true
  while (waiting.length && (waiting[0]!.put || quiet)) {
    const job = waiting.shift()!
    const { picture, put } = job
    if (!put) quiet = false
    called = job
    if (!stills.has(keyOf(picture))) {
      // The shape of a course's own picture is only here, not beside the page.
      const image = isSculpted(picture.scene) ? null : await paintedStill(picture, STILL_AT)
      if (image) stills.set(keyOf(picture), image)
      else {
        await pause()
        stillOf(picture)
      }
    }
    if (called === job) put?.()
  }
  busy = false
  if (waiting.length) inQuiet()
}
let asked = false
function inQuiet(): void {
  if (asked) return
  asked = true
  whenIdle(() => {
    asked = false
    void drawThem(true)
  }, 'last')
}
/** The one being drawn, until it is called off. */
let called: Job | null = null

function later(jobs: Job[], first = false): () => void {
  waiting = first ? [...jobs, ...waiting] : [...waiting, ...jobs]
  // What is close to the window cannot wait for the scroll that brings it to end.
  if (first) void pause().then(() => drawThem())
  else inQuiet()
  return () => {
    waiting = waiting.filter(job => !jobs.includes(job))
    if (called && jobs.includes(called)) called = null
  }
}

/** What each canvas shows. A page that is shown again has all its pictures still on it. */
const shows = new WeakMap<HTMLCanvasElement, string>()

const askers = new WeakMap<Element, () => void>()
const laidOut = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
  for (const { target } of entries) {
    laidOut!.unobserve(target)
    askers.get(target)?.()
  }
})

/** Asks something about an element's place when the browser has just laid the page out by itself, still before it paints. */
function onceLaidOut(el: Element, ask: () => void): () => void {
  if (!laidOut) {
    ask()
    return () => {}
  }
  askers.set(el, ask)
  laidOut.observe(el)
  return () => laidOut.unobserve(el)
}

/** Puts a picture on its canvas: at once where it is seen, and as soon as it is drawn further away. */
export function putStill(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, picture: Picture): (() => void) | undefined {
  const key = keyOf(picture)
  if (shows.get(canvas) === key) return
  const put = () => {
    ctx.putImageData(stillOf(picture), 0, 0)
    shows.set(canvas, key)
  }
  if (!stills.has(key)) {
    const callOff = later([{ picture, put }], true)
    const stop = onceLaidOut(canvas, () => {
      const { top, bottom } = canvas.getBoundingClientRect()
      // A page on its way in stands up to a screen away from where it will be.
      const height = window.innerHeight, away = document.documentElement.dataset.travel === undefined ? 0 : height
      if (shows.get(canvas) === key || bottom < -away || top > height + away) return
      callOff()
      put()
    })
    return () => {
      callOff()
      stop()
    }
  }
  put()
}

/** Has the pictures of these courses ready, by day and by night, before a page or the other theme asks for them. */
export function drawAhead(courses: readonly Pick<CourseCoverCourse, 'id' | 'hue' | 'art'>[]): () => void {
  const night = document.documentElement.dataset.theme === 'dark'
  return later([night, !night].flatMap(dark => courses.flatMap(({ id, hue, art }) => {
    const scene = sceneForLesson(id, art)
    // One whose shape is not here yet waits for the page that shows it: drawing ahead never downloads.
    if (isSculpted(scene) && !shapeHere(scene)) return []
    return [false, true].map(bare => ({ picture: { scene, hue, dark, w: STAGE_W, h: STAGE_H, foil: false, bare } }))
  })))
}

/** Draws these lesson pictures before any other, in the theme of now, for something that opens only once they are drawn. */
export function drawFirst(lessons: readonly Pick<CourseCoverCourse, 'id' | 'hue' | 'art'>[]): Promise<unknown> {
  const dark = document.documentElement.dataset.theme === 'dark'
  return Promise.all(lessons.map(({ id, hue, art }) => new Promise<void>(put => {
    later([{ picture: { scene: sceneForLesson(id, art), hue, dark, w: STAGE_W, h: STAGE_H, foil: false, bare: false }, put }], true)
  })))
}
