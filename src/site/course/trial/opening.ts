// Trial. The opening: the pressed cover's colour grows into the page while its picture flies to its
// new place. Transforms and opacity only.
//
// The colour starts moving at the press, before the course page exists: a copy of the page's wall is
// put over the Library and its motion handed to the compositor, and only then, one painted frame
// later, does the Library give way. On a slow computer the page takes a few hundred milliseconds to
// build, and the colour keeps moving meanwhile. When the page arrives its own wall and picture take
// up the same motion at the same point in time, and the copy goes.
import { coursePageHue } from '../../components/courseColors'
import './trial.css' // here, so the colour has its look before the course page has loaded

// Read once, at load: moving between pages drops the address's settings.
export const SETTINGS = new URLSearchParams(location.search)

const DURATION = 520
/** A page later than this after the press settles in instead of joining the flight. */
const LATE = 160
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

type Flight = { cover: DOMRect; start: number; layer: HTMLElement; ghost: HTMLElement | null }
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

/** Starts the colour at the press, and lets the Library go one painted frame later. */
export function watchCourseCards(): () => void {
  const onClick = (event: MouseEvent) => {
    if (replaying || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href*="#/course/"]')
    const cover = link?.querySelector('.sx-lib-cover')
    const hue = cover?.className.match(/sx-lib-hue-(\w+)/)?.[1]
    if (!link || !cover || !hue || still()) return
    flight?.layer.remove()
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
    const wall = layer.querySelector<HTMLElement>('.cj-wall')!
    const rect = cover.getBoundingClientRect()
    wall.style.transformOrigin = '0 0'
    const motion = wall.animate(grow(rect, wall.getBoundingClientRect()), { duration: DURATION, easing: EASE, fill: 'both' })
    flight = { cover: rect, start: performance.now(), layer, ghost: null }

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
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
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
  // The copy stays on top until the page has painted once, or a slow computer shows a white frame.
  requestAnimationFrame(() => requestAnimationFrame(() => current.layer.remove()))
  // The site fades each new page in. Here the colour brings the page, so that fade would only
  // show the Library through it.
  root.closest('.sx-page-enter')?.getAnimations().forEach(fade => fade.finish())
  // The Library stays whole until the page is here, then fades.
  const ghost = current.ghost
  ghost?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => ghost.remove())
  // The wall keeps the clock the press started, so a late page joins its motion part way through.
  const late = performance.now() - current.start
  const options: KeyframeAnimationOptions = { duration: DURATION, easing: EASE, fill: 'backwards' }
  const wall = root.querySelector<HTMLElement>('[data-open="wall"]')
  if (wall) {
    wall.style.transformOrigin = '0 0'
    wall.animate(grow(current.cover, wall.getBoundingClientRect()), options).startTime = current.start
  }
  const object = root.querySelector<HTMLElement>('[data-open="object"]')
  const parts = root.querySelectorAll<HTMLElement>('[data-open="rest"]')
  if (late > LATE) {
    // On a slow computer the colour has nearly arrived: the rest settles in, rather than flying.
    object?.animate([{ opacity: 0, transform: 'translateY(16px) scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE, fill: 'backwards' })
    parts.forEach((part, index) => {
      part.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 320, delay: 60 + index * 35, easing: EASE, fill: 'backwards' })
    })
    return
  }
  if (object) {
    const to = object.getBoundingClientRect()
    const w = current.cover
    const size = Math.min(w.width, w.height) * 0.9
    const dx = w.left + w.width / 2 - (to.left + to.width / 2)
    const dy = w.top + w.height / 2 - (to.top + to.height / 2)
    object.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${size / to.width})` }, { transform: 'none' }], options).startTime = current.start
    // Its fade starts when it arrives, so it never appears all at once.
    object.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, fill: 'backwards' })
  }
  parts.forEach((part, index) => {
    part.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 360, delay: 120 + index * 35, easing: EASE, fill: 'backwards' }).startTime = current.start
  })
}

watchCourseCards()
