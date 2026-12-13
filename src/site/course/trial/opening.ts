// Trial. The opening: the pressed cover's colour grows into the page while its picture flies to its
// new place. Transforms and opacity only.
// Read once, at load: moving between pages drops the address's settings.
export const SETTINGS = new URLSearchParams(location.search)

let from: { wall: DOMRect; ghost: HTMLElement | null; at: number } | null = null

/** Remembers the pressed course card, before the Library leaves the screen. */
export function watchCourseCards(): () => void {
  const onClick = (event: MouseEvent) => {
    const link = (event.target as Element | null)?.closest?.('a[href*="#/course/"]')
    const cover = link?.querySelector('.sx-lib-cover')
    if (!cover) return
    const main = document.querySelector<HTMLElement>('#site-main-content')
    let ghost: HTMLElement | null = null
    if (main) {
      const box = main.getBoundingClientRect()
      ghost = main.cloneNode(true) as HTMLElement
      ghost.removeAttribute('id')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.inert = true
      Object.assign(ghost.style, { position: 'absolute', width: `${box.width}px`, height: `${box.height}px`, margin: '0', pointerEvents: 'none' })
      ghost.dataset.left = String(box.left)
      ghost.dataset.top = String(box.top)
    }
    from = { wall: cover.getBoundingClientRect(), ghost, at: performance.now() }
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

export function playOpening(root: HTMLElement): void {
  const start = from
  from = null
  if (!start || performance.now() - start.at > 900 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const wall = root.querySelector<HTMLElement>('[data-open="wall"]')
  const object = root.querySelector<HTMLElement>('[data-open="object"]')
  if (start.ghost) {
    const ghost = start.ghost
    const box = (root.offsetParent ?? document.body).getBoundingClientRect()
    ghost.style.left = `${Number(ghost.dataset.left) - box.left}px`
    ghost.style.top = `${Number(ghost.dataset.top) - box.top}px`
    root.before(ghost) // under the growing colour
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => ghost.remove())
  }
  const options: KeyframeAnimationOptions = { duration: 520, easing: EASE, fill: 'backwards' }
  if (wall) {
    const to = wall.getBoundingClientRect()
    const w = start.wall
    wall.style.transformOrigin = '0 0'
    wall.animate([
      { transform: `translate(${w.left - to.left}px, ${w.top - to.top}px) scale(${w.width / to.width}, ${w.height / to.height})` },
      { transform: 'none' },
    ], options)
  }
  if (object) {
    const to = object.getBoundingClientRect()
    const w = start.wall
    const size = Math.min(w.width, w.height) * 0.9
    const dx = w.left + w.width / 2 - (to.left + to.width / 2)
    const dy = w.top + w.height / 2 - (to.top + to.height / 2)
    object.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${size / to.width})` },
      { transform: 'none' },
    ], options)
    object.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, fill: 'backwards' })
  }
  root.querySelectorAll<HTMLElement>('[data-open="rest"]').forEach((part, index) => {
    part.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 360, delay: 120 + index * 35, easing: EASE, fill: 'backwards' })
  })
}
