// Trial. The opening: the pressed cover's colour grows into the page while its picture flies to its
// new place. Transforms and opacity only.
//
// It all starts at the press, before the course page exists: a copy of the page's wall, and of the
// lesson's picture, is put over the Library and its motion handed to the compositor, and only then,
// one painted frame later, does the Library give way. On a slow computer the page takes a few
// hundred milliseconds to build, and the colour and the picture keep moving meanwhile. When the
// page arrives its own wall and picture take up the same motion at the same point in time, and the
// copy goes.
import { coursePageHue } from '../../components/courseColors'
import { getSiteCourses } from '../../courses'
import { stageArt } from './model'
import { SETTINGS } from './settings'
import { stagePicture } from './stage'
import './trial.css' // here, so the colour has its look before the course page has loaded

const DURATION = 520
/** A page later than this after the press settles its words in instead of joining the flight. */
const LATE = 160
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const OPTIONS: KeyframeAnimationOptions = { duration: DURATION, easing: EASE, fill: 'backwards' }

type Flight = { cover: DOMRect; start: number; layer: HTMLElement; ghost: HTMLElement | null; fade: Animation | null }
let flight: Flight | null = null
let replaying = false

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The move from the pressed cover to where a wall ends up, as transform keyframes. */
function grow(cover: DOMRect, to: DOMRect): Keyframe[] {
  return [
    { transform: `translate(${cover.left - to.left}px, ${cover.top - to.top}px) scale(${cover.width / to.width}, ${cover.height / to.height})` },
    { transform: 'none' },
  ]
}

/** The move from the middle of the pressed cover to where the picture ends up. */
function fly(cover: DOMRect, to: DOMRect): Keyframe[] {
  const size = Math.min(cover.width, cover.height) * 0.9
  const dx = cover.left + cover.width / 2 - (to.left + to.width / 2)
  const dy = cover.top + cover.height / 2 - (to.top + to.height / 2)
  return [{ transform: `translate(${dx}px, ${dy}px) scale(${size / to.width})` }, { transform: 'none' }]
}

/** A picture fades in once it is decoded, so it never appears half drawn. */
function fadeIn(element: HTMLElement, ready: Promise<unknown>): Animation {
  const fade = element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, fill: 'backwards' })
  fade.pause()
  void ready.then(() => fade.play())
  return fade
}

// The opening's picture, fetched and decoded while the pointer rests on a card or presses it, so it
// is ready by the press. Kept here, so the browser keeps the decoded copy.
type Warm = { src: string; lesson: boolean; ready: Promise<unknown>; done: boolean }
const warmed = new Map<string, Warm>()
function courseIdOf(target: EventTarget | null): string | null {
  const href = (target as Element | null)?.closest?.('a[href*="#/course/"]')?.getAttribute('href')
  const id = href?.match(/#\/course\/([^/?#]+)$/)?.[1]
  return id ? decodeURIComponent(id) : null
}
function warm(event: Event): Warm | null {
  const id = courseIdOf(event.target)
  if (!id) return null
  const known = warmed.get(id)
  if (known) return known
  const course = getSiteCourses().allKnown.find(item => item.id === id)
  if (!course) return null
  const art = stageArt(course)
  const picture = new Image()
  picture.src = art.src
  const entry: Warm = { ...art, ready: Promise.resolve(), done: false }
  entry.ready = picture.decode().catch(() => {}).finally(() => { entry.done = true })
  warmed.set(id, entry)
  return entry
}

/** Starts the colour and the picture at the press, and lets the Library go one painted frame later. */
export function watchCourseCards(): () => void {
  const onClick = (event: MouseEvent) => {
    if (replaying || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href*="#/course/"]')
    const cover = link?.querySelector('.sx-lib-cover')
    const hue = cover?.className.match(/sx-lib-hue-(\w+)/)?.[1]
    if (!link || !cover || !hue || still()) return
    if (flight) end(flight)
    event.preventDefault()
    event.stopPropagation()

    const main = document.querySelector<HTMLElement>('#site-main-content')
    const colours = coursePageHue(hue as Parameters<typeof coursePageHue>[0])
    const layer = document.createElement('div')
    layer.className = 'cj cj-flight'
    layer.setAttribute('aria-hidden', 'true')
    layer.style.setProperty('--course-l', colours.light)
    layer.style.setProperty('--course-d', colours.dark)
    layer.style.top = `${(main?.getBoundingClientRect().top ?? 0) + window.scrollY}px`
    layer.innerHTML = '<div class="cj-one"><div class="cj-wall"></div></div>'
    document.body.append(layer)
    const stage = layer.querySelector<HTMLElement>('.cj-one')!
    const wall = layer.querySelector<HTMLElement>('.cj-wall')!
    const rect = cover.getBoundingClientRect()
    const start = performance.now()
    wall.style.transformOrigin = '0 0'
    const motion = wall.animate(grow(rect, wall.getBoundingClientRect()), { ...OPTIONS, fill: 'both' })

    // The lesson's picture flies too, to the place One at a Time will give it.
    let fade: Animation | null = null
    const art = warm(event)
    if (art?.lesson && (SETTINGS.get('structure') ?? 'one') === 'one') {
      const box = stage.getBoundingClientRect()
      const to = stagePicture(box, matchMedia('(max-width: 639px)').matches)
      const picture = document.createElement('img')
      picture.className = 'cj-flight-art'
      picture.src = art.src
      picture.alt = ''
      Object.assign(picture.style, { left: `${to.left - box.left}px`, top: `${to.top - box.top}px`, width: `${to.width}px`, height: `${to.height}px` })
      stage.append(picture)
      picture.animate(fly(rect, to), { ...OPTIONS, fill: 'both' })
      // Decoded by the press (the pointer rested on the card): it shows at once, with no wait on a
      // busy page. Otherwise it waits for its decode.
      fade = art.done ? picture.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, fill: 'backwards' }) : fadeIn(picture, art.ready)
    }
    flight = { cover: rect, start, layer, ghost: null, fade }

    // After this frame is painted the motion runs on its own, so the heavy part may begin.
    requestAnimationFrame(() => setTimeout(() => {
      const current = flight
      if (current?.layer !== layer) return
      if (main) {
        // A still copy of the Library waits behind the page, so it shows where the Library was
        // once the Library is gone. It never moves, so it is never painted twice. First in the
        // page and at level 0, it covers the site's white ground but stays under the course page,
        // whose parts are all placed.
        const box = main.getBoundingClientRect()
        const ghost = main.cloneNode(true) as HTMLElement
        ghost.removeAttribute('id')
        ghost.inert = true
        Object.assign(ghost.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: '0', zIndex: '0', pointerEvents: 'none', willChange: 'opacity' })
        document.body.prepend(ghost)
        current.ghost = ghost
      }
      replaying = true
      try { link.click() } finally { replaying = false }
      // If no course page takes over, the copy does not stay.
      motion.finished.then(() => { if (flight === current) end(current) }, () => {})
    }, 0))
  }
  document.addEventListener('pointerover', warm, true)
  document.addEventListener('pointerdown', warm, true)
  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('pointerover', warm, true)
    document.removeEventListener('pointerdown', warm, true)
    document.removeEventListener('click', onClick, true)
  }
}

function end(done: Flight) {
  if (flight === done) flight = null
  done.layer.remove()
  done.ghost?.remove()
}

/** The course page takes over the motion the press started, at the point it has reached. */
export function playOpening(root: HTMLElement): void {
  const current = flight
  if (!current) return
  flight = null
  // The site fades each new page in. Here the colour brings the page, so that fade would only
  // show the Library through it.
  root.closest('.sx-page-enter')?.getAnimations().forEach(fade => fade.finish())
  // The Library stays whole until the page is here, then fades.
  const ghost = current.ghost
  ghost?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => ghost.remove())

  // The wall and the picture keep the clock the press started, so a late page joins them part way.
  const wall = root.querySelector<HTMLElement>('[data-open="wall"]')
  if (wall) {
    wall.style.transformOrigin = '0 0'
    wall.animate(grow(current.cover, wall.getBoundingClientRect()), OPTIONS).startTime = current.start
  }
  const object = root.querySelector<HTMLElement>('[data-open="object"]')
  const picture = object?.matches('img') ? object as HTMLImageElement : object?.querySelector('img')
  const decoded = !picture || picture.complete ? Promise.resolve() : picture.decode().catch(() => {})
  // The copy stays on top until the page's picture is decoded and painted, or a slow computer
  // shows a white frame or an empty stand.
  void decoded.then(() => requestAnimationFrame(() => requestAnimationFrame(() => current.layer.remove())))

  const late = performance.now() - current.start > LATE
  if (object && (current.fade || !late)) {
    object.animate(fly(current.cover, object.getBoundingClientRect()), OPTIONS).startTime = current.start
    // Already showing in the copy: the page's picture shows from the same moment.
    const shown = current.fade?.startTime
    if (shown != null) object.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, fill: 'backwards' }).startTime = shown
    else fadeIn(object, decoded)
  } else if (object) {
    // No copy flew, and the colour has nearly arrived: the picture settles in rather than flying.
    const settle = object.animate([{ opacity: 0, transform: 'translateY(16px) scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE, fill: 'backwards' })
    settle.pause()
    void decoded.then(() => settle.play())
  }
  root.querySelectorAll<HTMLElement>('[data-open="rest"]').forEach((part, index) => {
    if (late) {
      part.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 320, delay: 60 + index * 35, easing: EASE, fill: 'backwards' })
    } else {
      part.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 360, delay: 120 + index * 35, easing: EASE, fill: 'backwards' }).startTime = current.start
    }
  })
}

watchCourseCards()
