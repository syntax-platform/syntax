import type { CSSProperties } from 'react'
import { SYNTAX_S } from './SyntaxLogo'
import './syntaxWord.css'

/** One letter: its shape, drawn from x = 0 and on the S's own height, and how far its ink reaches left and right of that. */
export type Letter = readonly [shape: string, left: number, right: number]
export type Letters = Record<'y' | 'n' | 't' | 'a' | 'x', Letter>

/**
 * The other five letters of the name, after the a the owner picked: upright strokes as heavy as the S, one round outer
 * shoulder of 11, straight cuts everywhere else. Lines across are a little lighter, so that the a stays open inside.
 */
export const LETTERS: Letters = {
  y: ['M0 17.5H8.5V33.3a3 3 0 0 0 3 3H16.5V17.5H25V46.6a11 11 0 0 1-11 11H3V49.9H13.5a3 3 0 0 0 3-3V44H11a11 11 0 0 1-11-11Z', 0, 25],
  n: ['M0 17.5H14a11 11 0 0 1 11 11V50.75H16.5V28.2a3 3 0 0 0-3-3H8.5V50.75H0Z', 0, 25],
  t: ['M0 12H8.5V17.5H15V25.2H8.5V40.05a3 3 0 0 0 3 3H15V50.75H11a11 11 0 0 1-11-11V25.2H-6V17.5H0Z', -6, 15],
  a: ['M2 17.5H15.5a11 11 0 0 1 11 11V50.75H8.5a8.5 8.5 0 0 1-8.5-8.5V38.5a8 8 0 0 1 8-8H18V27.6a2.5 2.5 0 0 0-2.5-2.5H2ZM18 36.3H10.6a2.2 2.2 0 0 0-2.2 2.2V41.75a2.2 2.2 0 0 0 2.2 2.2H18Z', 0, 26.5],
  x: ['M0 17.5H8.5V24.7L13.5 29.23L18.5 24.7V17.5H27V27.7L19.4 34.13L27 40.55V50.75H18.5V43.55L13.5 39.02L8.5 43.55V50.75H0V40.55L7.6 34.13L0 27.7Z', 0, 27],
}

/** The room before each letter, by eye: two straight sides stand further apart than two that open to each other. */
const ROOM: Record<keyof Letters, number> = { y: 4.8, n: 5.4, t: 4.2, a: 3.2, x: 3.6 }

/** The S's box starts here, and its ink ends there (SYNTAX_S). */
const START = 13
const S_ENDS = 50.25
/** Its box is this large. */
const BOX = 38

export interface SyntaxWordProps {
  className?: string
  /** Without its S, where the S is a thing of its own (the bar). The letters stand where they would beside it. */
  noS?: boolean
  letters?: Letters
}

/** Syntax, drawn. `--mark-size` is the size of its S, so it takes the place of the S alone wherever that stands. */
export function SyntaxWord({ className, noS = false, letters = LETTERS }: SyntaxWordProps) {
  let at = S_ENDS
  const placed = (['y', 'n', 't', 'a', 'x'] as const).map((name, i) => {
    const [shape, left, right] = letters[name]
    const x = at + ROOM[name] - left
    at = x + right
    return { name, shape, x, i }
  })
  const wide = at - START
  return (
    <svg
      className={className ? `sx-word ${className}` : 'sx-word'}
      style={{ '--word-ratio': wide / BOX } as CSSProperties}
      viewBox={`${START} ${START} ${wide} ${BOX}`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {!noS && <path d={SYNTAX_S.path} fill="none" stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />}
      {placed.map(({ name, shape, x, i }) => (
        <g key={name} data-letter={name} style={{ '--i': i } as CSSProperties}>
          <path d={shape} transform={`translate(${x.toFixed(2)} 0)`} />
        </g>
      ))}
    </svg>
  )
}
