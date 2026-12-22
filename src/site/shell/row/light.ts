import type { FocusEvent, PointerEvent } from 'react'

const placeOf = (target: EventTarget) => (target as HTMLElement).closest<HTMLElement>('.sx-place, .sx-dock-house')

/** Brings the light to a place. Out of the dark it is simply there and comes into sight; lit, it glides. */
function bring(nav: HTMLElement, place: HTMLElement | null, down = false): void {
  if (!place) return
  const house = place.matches('.sx-dock-house')
  // The house stands on a ground of its own, and the light never crosses the land between the two.
  const glides = nav.dataset.light === 'names' && !house
  if (!house && !glides) nav.dataset.lightNew = ''
  if (!house) {
    nav.style.setProperty('--light-at', `${place.offsetLeft + 3}px`)
    nav.style.setProperty('--light-wide', String(place.offsetWidth - 6))
  }
  if (!house && !glides) {
    void nav.offsetWidth
    delete nav.dataset.lightNew
  }
  nav.dataset.light = house ? 'house' : 'names'
  nav.toggleAttribute('data-light-down', down)
}

const away = (nav: HTMLElement) => {
  delete nav.dataset.light
  nav.removeAttribute('data-light-down')
}

/** The one light of the row: it says which place is pointed at, reached or held, and nothing else there changes. */
export const lights = {
  onPointerOver: (event: PointerEvent<HTMLElement>) => {
    // Between two names it stays with the last one.
    if (event.pointerType === 'mouse') bring(event.currentTarget, placeOf(event.target), event.buttons > 0)
  },
  onPointerLeave: (event: PointerEvent<HTMLElement>) => away(event.currentTarget),
  onPointerDown: (event: PointerEvent<HTMLElement>) => bring(event.currentTarget, placeOf(event.target), true),
  onPointerUp: (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') event.currentTarget.removeAttribute('data-light-down')
    else away(event.currentTarget)
  },
  onPointerCancel: (event: PointerEvent<HTMLElement>) => away(event.currentTarget),
  onFocus: (event: FocusEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).matches(':focus-visible')) bring(event.currentTarget, placeOf(event.target))
  },
  onBlur: (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) away(event.currentTarget)
  },
}
