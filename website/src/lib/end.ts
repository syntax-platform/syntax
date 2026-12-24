import { nudge } from './nudge'
import { stretch } from './stretch'

const DUST = ['#ffffff', '#e8e6f8', '#c9c6e2', '#ffd34d']

/** The place is the way in for as long as the page's end is in sight, and its title again above that. The gold letters fall into their place one after the other, each with its dust, once, when there is somebody to see it. */
export function end(place: HTMLElement) {
  const world = place.closest<HTMLElement>('.place')!
  // The page still lies over all of it when it changes.
  new IntersectionObserver(([past]) => world.toggleAttribute('data-end', past!.isIntersecting), { rootMargin: '0px 0px 120px 0px' }).observe(document.querySelector('.past')!)
  if (!document.documentElement.classList.contains('plays')) return
  const go = place.querySelector<HTMLElement>('.go')!
  const letters = [...go.querySelectorAll<HTMLElement>('.letter')]
  nudge(go.querySelector<HTMLElement>('.letters')!)
  stretch(document.querySelector<HTMLElement>('.page')!, go)

  function land(letter: HTMLElement) {
    const p = Number(getComputedStyle(place).getPropertyValue('--p'))
    const [box, from] = [place.getBoundingClientRect(), letter.getBoundingClientRect()]
    for (let i = 0; i < 14; i++) {
      const bit = document.createElement('i')
      const side = i % 2 ? 1 : -1
      const [out, up] = [side * (8 + Math.random() * 30) * p, (3 + Math.random() * 14) * p]
      bit.className = 'dust'
      bit.style.left = `${from.left - box.left + from.width / 2 + side * Math.random() * from.width * 0.45}px`
      bit.style.top = `${from.bottom - box.top - p * 2}px`
      bit.style.background = DUST[i % DUST.length]!
      place.append(bit)
      const way = Array.from({ length: 7 }, (_, k) => ({ transform: `translate(${(out * k) / 6}px, ${-up * 4 * (k / 6) * (1 - k / 6)}px)`, opacity: k < 5 ? 1 : 0 }))
      void bit.animate(way, { duration: 420 + Math.random() * 320, easing: 'ease-out' }).finished.finally(() => bit.remove())
    }
    go.animate([{ transform: 'none' }, { transform: `translateY(${p}px)` }, { transform: 'none' }], { duration: 120 })
  }

  new IntersectionObserver(([seen], watch) => {
    if (!seen!.isIntersecting) return
    watch.disconnect()
    place.dataset.seen = ''
    for (const [i, letter] of letters.entries()) {
      const high = letter.getBoundingClientRect().bottom - place.getBoundingClientRect().top
      const fall = letter.animate([{ translate: `0 ${-high}px` }, { translate: '0 0' }], { duration: 430, delay: i * 130, easing: 'cubic-bezier(0.33, 0, 0.67, 0.33)', fill: 'backwards' })
      void fall.finished.then(() => land(letter), () => {})
    }
  }, { rootMargin: '0px 0px -45% 0px' }).observe(document.querySelector('.past')!)
}
