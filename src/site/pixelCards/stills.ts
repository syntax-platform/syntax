import { whenIdle } from '../core/whenIdle'
import type { CourseCoverCourse } from '../components/CourseCover'
import { sceneForLesson } from './courseSceneMap'
import { drawing, type Picture } from './picture'
import { isSculpted, shapeHere } from './sculpture'
import { STAGE_H, STAGE_W } from './stage'

/** The moment of its loop a picture stands still at: every scene is at its fullest here. */
export const STILL_AT = 1.2

/** Every picture's still moment, drawn once however often it is shown. About 28 KB each. */
const stills = new Map<string, ImageData>()

function stillOf(picture: Picture): ImageData {
  const key = JSON.stringify(picture)
  let image = stills.get(key)
  if (!image) stills.set(key, (image = drawing(picture).at(STILL_AT)))
  return image
}

/** Drawn one at a time while nothing else is to be done, so no press ever waits for them. */
let waiting: (() => void)[] = []
/** Safari has no idle moments to ask for, only pauses. */
const nextPause = (run: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(run) : window.setTimeout(run, 30))
function next(): void {
  waiting.shift()?.()
  if (waiting.length > 0) nextPause(next)
}
function later(jobs: (() => void)[], first = false): () => void {
  if (waiting.length === 0) whenIdle(next)
  waiting = first ? [...jobs, ...waiting] : [...waiting, ...jobs]
  return () => { waiting = waiting.filter(job => !jobs.includes(job)) }
}

/** Puts a picture on its canvas: at once where it is seen, and in a quiet moment further away. */
export function putStill(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, picture: Picture): (() => void) | undefined {
  const put = () => ctx.putImageData(stillOf(picture), 0, 0)
  if (!stills.has(JSON.stringify(picture))) {
    const { top, bottom } = canvas.getBoundingClientRect()
    // A page on its way in stands up to a screen away from where it will be.
    const height = window.innerHeight, away = document.documentElement.dataset.travel === undefined ? 0 : height
    if (bottom < -away || top > height + away) return later([put], true)
  }
  put()
}

/** Has the pictures of these courses ready, by day and by night, before a page or the other theme asks for them. */
export function drawAhead(courses: readonly Pick<CourseCoverCourse, 'id' | 'hue' | 'art'>[]): () => void {
  const night = document.documentElement.dataset.theme === 'dark'
  return later([night, !night].flatMap(dark => courses.flatMap(({ id, hue, art }) => [false, true].map(bare => () => {
    const scene = sceneForLesson(id, art)
    // One whose shape is not here yet waits for the page that shows it: drawing ahead never downloads.
    if (!isSculpted(scene) || shapeHere(scene)) stillOf({ scene, hue, dark, w: STAGE_W, h: STAGE_H, foil: false, bare })
  }))))
}
