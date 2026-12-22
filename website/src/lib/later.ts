/** The physics comes by itself once the page is up, or at once if someone is already scrolling. */
export function falling(stage: HTMLElement, heading: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let started = false
  const start = async () => {
    if (started) return
    started = true
    const [{ falling }] = await Promise.all([import('./fall'), document.fonts.ready])
    falling(stage, heading)
  }
  addEventListener('scroll', start, { once: true, passive: true })
  if (document.readyState === 'complete') setTimeout(start, 600)
  else addEventListener('load', () => setTimeout(start, 600), { once: true })
}
