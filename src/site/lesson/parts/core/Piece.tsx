// The solid piece of every page with tiles, in a space and beside it (build-from-tiles/tiles.css).
import type { CSSProperties, ReactNode } from 'react'
import { Cross, Tick } from './Marks'
import '../choose-many/pieces.css'

/** A piece let go over its hole is in it at once, and is still seen to go there. */
export const LANDS = 90

/** Maths that is higher than a line of words. Every piece of its page is then as high as one that holds it. */
export const isTall = (latex: string) => /\\[dt]?frac|\\sqrt|_|\^(?!\{?\\circ)/.test(latex)

export type PieceLook = 'picked' | 'right' | 'again' | 'shown'

/** The sign on the corner of what was checked: a piece, or a board that is right or not as a whole. */
export const Sign = ({ look }: { look?: PieceLook }) => !look || look === 'picked' ? null : <i className="sx-tile-sign" data-look={look} aria-hidden="true">{look === 'again' ? <Cross /> : <Tick />}</i>

/** `live` is the one that is seen; the others only keep the room. `signed` is a piece that is judged by itself.
 *  `wide` is how many letters it has room for at least, so that all that may lie in one hole are as wide as the hole. */
export function Piece({ children, live, look, signed, wide }: { children: ReactNode; live?: boolean; look?: PieceLook; signed?: boolean; wide?: number }) {
  return (
    <span className="sx-tile-face sx-solid" data-live={live ? '' : undefined} data-look={look} style={wide ? { '--signs': wide } as CSSProperties : undefined}>
      <span>{children}</span>
      {signed ? <Sign look={look} /> : null}
    </span>
  )
}
