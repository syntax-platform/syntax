// Adapted from T3 Code's marketing home motion (MIT, see THIRD-PARTY-NOTICES.md). The marks around the title lean
// toward the pointer, and the terminal's caret blinks, only while they are on screen, the tab is visible and reduced
// motion is off. The hero's size is read when the pointer enters it or the window resizes, never on each frame
// (DECISIONS N41).
export function startHomeMotion({ hero, field, caret }: { hero: HTMLElement; field: HTMLElement; caret: HTMLElement }) {
  if (typeof IntersectionObserver === 'undefined') return

  const marks = Array.from(field.querySelectorAll<HTMLElement>('.hero-float-mark'))
  const gated = [...marks, caret]
  const visible = new Set<Element>()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const finePointer = window.matchMedia('(pointer: fine)')
  let frame: number | undefined
  let pointer: { x: number; y: number } | null = null
  let bounds: DOMRect | null = null

  const canMove = (element: Element) =>
    visible.has(element) && document.visibilityState === 'visible' && !reducedMotion.matches
  const canLean = () => finePointer.matches && marks.some(canMove)

  function resetPointer() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    pointer = null
    field.style.setProperty('--px', '0px')
    field.style.setProperty('--py', '0px')
  }

  function update() {
    for (const element of gated) {
      element.style.setProperty('--home-motion-state', canMove(element) ? 'running' : 'paused')
    }
    const lean = canLean()
    field.style.setProperty('--parallax-duration', lean ? '0.7s' : '0s')
    if (!lean) resetPointer()
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    update()
  })
  for (const element of gated) observer.observe(element)

  const measure = () => {
    bounds = hero.getBoundingClientRect()
  }
  hero.addEventListener('pointerenter', measure)
  window.addEventListener('resize', () => (bounds = null), { passive: true })
  window.addEventListener('scroll', () => (bounds = null), { passive: true })

  hero.addEventListener('pointermove', event => {
    if (!canLean()) return
    pointer = { x: event.clientX, y: event.clientY }
    frame ??= requestAnimationFrame(() => {
      frame = undefined
      if (!pointer || !canLean()) return
      if (!bounds) measure()
      const box = bounds!
      if (box.width === 0 || box.height === 0) return
      field.style.setProperty('--px', `${(((pointer.x - box.left) / box.width - 0.5) * 36).toFixed(1)}px`)
      field.style.setProperty('--py', `${(((pointer.y - box.top) / box.height - 0.5) * 28).toFixed(1)}px`)
    })
  })
  hero.addEventListener('pointerleave', resetPointer)
  document.addEventListener('visibilitychange', update)
  reducedMotion.addEventListener('change', update)
  finePointer.addEventListener('change', update)
  update()
}
