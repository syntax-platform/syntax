import type { ReactNode } from 'react'
import { routePreloadProps } from '../frame/routePreload'
import { PLACES } from './placeList'
import './places.css'

/**
 * The notch the places stand on: it hangs from the top edge of the window, or in a hand stands on the bottom one. It is
 * three pieces, two ends and what is between them, so Home can stretch it out of the S (foldNotch.ts).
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

/** Library, Community and Create. On Home the halves of the S stand at either end, in the room `ends` keeps for them. */
export function Places({ path, ends = false, inert, onNavigate }: { path: string; ends?: boolean; inert?: boolean; onNavigate: (path: string) => void }) {
  const end = (side: string): ReactNode => ends && <i data-slot={side} />
  return (
    <nav className="sx-places" aria-label="Places" inert={inert || undefined}>
      <NotchGround />
      {end('left')}
      {PLACES.map(place => (
        <a
          key={place.id}
          href={place.path}
          className="sx-place"
          aria-current={place.within.test(path) ? 'page' : undefined}
          data-testid={`place-${place.id}`}
          {...routePreloadProps(place.path)}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate(place.path)
          }}
        >
          {place.label}
        </a>
      ))}
      {end('right')}
    </nav>
  )
}
