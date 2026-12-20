// Adapted from T3 Code's marketing home motion (MIT, see THIRD-PARTY-NOTICES.md): pictures lean toward the pointer, and
// things that loop do so only while they are on screen and the tab is visible. A picture's size is read when the
// pointer enters its section or the window changes, never on each frame (DECISIONS N41).

/** How far a picture turns, in degrees, when the pointer is at the edge of its section. */
const TURN = 9

export function startPageMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const finePointer = window.matchMedia('(pointer: fine)')

  const onScreen = new Set<Element>()
  const live = [...document.querySelectorAll<HTMLElement>('[data-live]')]
  const update = () => {
    for (const element of live) element.dataset.live = onScreen.has(element) && !document.hidden ? 'on' : 'off'
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) onScreen.add(entry.target)
      else onScreen.delete(entry.target)
    }
    update()
  })
  for (const element of live) observer.observe(element)
  document.addEventListener('visibilitychange', update)

  for (const tilt of document.querySelectorAll<HTMLElement>('[data-tilt]')) {
    const area = tilt.closest<HTMLElement>('[data-tilt-area]') ?? tilt
    let box: DOMRect | null = null
    let pointer = { x: 0, y: 0 }
    let frame = 0

    const lean = (x: number, y: number) => {
      tilt.style.setProperty('--lean-y', `${(x * TURN).toFixed(2)}deg`)
      tilt.style.setProperty('--lean-x', `${(y * -TURN).toFixed(2)}deg`)
    }
    const forget = () => {
      box = null
    }
    window.addEventListener('resize', forget, { passive: true })
    window.addEventListener('scroll', forget, { passive: true })

    area.addEventListener('pointermove', event => {
      if (reduced.matches || !finePointer.matches) return
      pointer = { x: event.clientX, y: event.clientY }
      frame ||= requestAnimationFrame(() => {
        frame = 0
        box ??= area.getBoundingClientRect()
        lean((pointer.x - box.left) / box.width - 0.5, (pointer.y - box.top) / box.height - 0.5)
      })
    })
    area.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame)
      frame = 0
      lean(0, 0)
    })
  }
}
