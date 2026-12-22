import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { routePreloadProps } from '../frame/routePreload'
import { House } from './House'
import type { NavigateOptions } from './place'
import { PLACES } from './placeList'
import './places.css'

/**
 * A ground cut from the edge of the window: it hangs from the top one, or in a hand stands on the bottom one. It is three
 * pieces, two ends and what is between them, so Home can stretch it out of the S (foldNotch.ts).
 */
export function NotchGround() {
  return (
    <span className="sx-notch-ground" aria-hidden="true">
      <i data-piece="middle" />
      <i data-piece="left" />
      <i data-piece="right" />
    </span>
  )
}

/** Puts the bar that marks where you are under the one you are on. It glides there, except when the window changes. */
function useMark(path: string) {
  const row = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const nav = row.current
    if (!nav) return
    const place = () => {
      const here = nav.querySelector<HTMLElement>('[aria-current] > .sx-place-word')
      let left = 0
      for (let at = here; at && at !== nav; at = at.offsetParent as HTMLElement | null) left += at.offsetLeft
      if (here) nav.style.setProperty('--mark', `translateX(${left}px) scaleX(${here.offsetWidth / 100})`)
      nav.toggleAttribute('data-marked', Boolean(here))
    }
    const settle = () => {
      nav.dataset.still = ''
      place()
      void nav.offsetWidth
      delete nav.dataset.still
    }
    if (nav.hasAttribute('data-marked')) place()
    else settle()
    if (typeof ResizeObserver === 'undefined') return
    let width = nav.offsetWidth
    const watch = new ResizeObserver(() => {
      if (nav.offsetWidth === width) return
      width = nav.offsetWidth
      settle()
    })
    watch.observe(nav)
    return () => watch.disconnect()
  }, [path])
  return row
}

export interface PlacesProps {
  path: string
  /** On Home the halves of the S stand at either end of the names, in the room kept for them, and there is no way Home. */
  home?: boolean
  inert?: boolean
  onNavigate: (path: string, options?: NavigateOptions) => void
}

/**
 * Library, Community and Create, and on every page but Home a small ground of its own beside them that leads there. Home
 * keeps that ground too, unseen and out of reach, folded into the left end of the names, where it comes out as you leave.
 */
export function Places({ path, home = false, inert, onNavigate }: PlacesProps) {
  const row = useMark(path)
  const press = (to: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(to, { open: true })
  }
  return (
    <nav ref={row} className="sx-places" aria-label="Places" inert={inert || undefined}>
      <span className="sx-places-ground is-home" data-ground="home" aria-hidden={home || undefined}>
        <NotchGround />
        {home ? (
          <House />
        ) : (
          <a href="/" className="sx-place" aria-label="Home" title="Home" data-open="" data-testid="place-home" onClick={press('/')}>
            <House />
          </a>
        )}
      </span>
      <span className="sx-places-ground" data-ground="names">
        <NotchGround />
        {home && <i data-slot="left" />}
        {PLACES.map(place => (
          <a
            key={place.id}
            href={place.path}
            className="sx-place"
            aria-current={place.within.test(path) ? 'page' : undefined}
            data-testid={`place-${place.id}`}
            {...routePreloadProps(place.path)}
            onClick={press(place.path)}
          >
            <span className="sx-place-word">{place.label}</span>
          </a>
        ))}
        {home && <i data-slot="right" />}
      </span>
      <i className="sx-place-mark" data-piece="mark" aria-hidden="true" />
    </nav>
  )
}
