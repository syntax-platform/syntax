// The solid piece of every page with tiles, in a space and beside it (build-from-tiles/tiles.css).
import type { ReactNode } from 'react'
import { Cross, Tick } from './Marks'
import '../choose-many/pieces.css'

export type PieceLook = 'picked' | 'right' | 'again' | 'shown' | 'tried'

/** `live` is the one that is seen; the others only keep the room. In a space it has its look, and once checked its sign. */
export function Piece({ children, live, look }: { children: ReactNode; live?: boolean; look?: PieceLook }) {
  const sign = look === 'again' ? <Cross /> : look === 'right' || look === 'shown' ? <Tick /> : null
  return (
    <span className="sx-tile-face sx-solid" data-live={live ? '' : undefined} data-look={look}>
      <span>{children}</span>
      {sign ? <i className="sx-tile-sign" aria-hidden="true">{sign}</i> : null}
    </span>
  )
}
