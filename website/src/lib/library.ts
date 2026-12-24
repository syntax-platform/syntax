import { fall } from './fall'

/** Pressing a course shows it in the app's own window below. With motion the courses are loose, and fall in. */
export function library(place: HTMLElement) {
  const look = place.querySelector<HTMLAnchorElement>('.look')!
  const tiles = [...place.querySelectorAll<HTMLAnchorElement>('.tile')]
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  function show(tile: HTMLAnchorElement) {
    if (tile.hasAttribute('aria-current')) return
    for (const each of tiles) each.toggleAttribute('aria-current', each === tile)
    look.href = tile.href
    look.style.setProperty('--course', tile.style.getPropertyValue('--course'))
    look.querySelector('[data-name]')!.textContent = tile.dataset.name!
    for (const screen of look.querySelectorAll<HTMLElement>('.screen')) {
      const now = screen.querySelector('img')!
      const next = now.cloneNode() as HTMLImageElement
      next.loading = 'eager'
      next.className = 'over'
      next.src = now.src.replace(/[^/]+\.webp$/, `${tile.dataset.id}${screen.matches('.phone') ? '-phone' : ''}.webp`)
      // The old picture stays until the new one can be drawn. If it never comes, the old one stays.
      void next.decode().then(async () => {
        if (!tile.hasAttribute('aria-current')) return
        screen.append(next)
        if (!calm) await next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }).finished
        next.className = ''
        for (const old of screen.querySelectorAll('img')) if (old !== next) old.remove()
      }, () => {})
    }
  }

  for (const tile of tiles) {
    tile.setAttribute('role', 'button')
    tile.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return
      event.preventDefault()
      show(tile)
      const { top, bottom, height } = look.getBoundingClientRect()
      if (Math.min(bottom, innerHeight) - Math.max(top, 0) < Math.min(height, innerHeight) * 0.6) look.scrollIntoView({ block: height > innerHeight - 90 ? 'start' : 'center' })
    })
    tile.addEventListener('keydown', event => {
      if (event.key !== ' ') return
      event.preventDefault()
      tile.click()
    })
  }
  if (!calm) fall(place, tiles, place.querySelector<HTMLElement>('.stairs')!, look)
}
