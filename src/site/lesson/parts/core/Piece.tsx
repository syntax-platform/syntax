// The solid piece of every page with tiles, in a space and beside it (build-from-tiles/tiles.css).
import type { ReactNode } from 'react'
import { Cross, Tick } from './Marks'
import '../choose-many/pieces.css'

export type PieceLook = 'picked' | 'right' | 'again' | 'shown'

/** The sign on the corner of what was checked: a piece, or a board that is right or not as a whole. */
export const Sign = ({ look }: { look?: PieceLook }) => !look || look === 'picked' ? null : <i className="sx-tile-sign" data-look={look} aria-hidden="true">{look === 'again' ? <Cross /> : <Tick />}</i>

/** `live` is the one that is seen; the others only keep the room. `signed` is a piece that is judged by itself. */
export function Piece({ children, live, look, signed }: { children: ReactNode; live?: boolean; look?: PieceLook; signed?: boolean }) {
  return (
    <span className="sx-tile-face sx-solid" data-live={live ? '' : undefined} data-look={look}>
      <span>{children}</span>
      {signed ? <Sign look={look} /> : null}
    </span>
  )
}
