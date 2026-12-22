import type { CSSProperties } from 'react'
import { SYNTAX_S } from './SyntaxLogo'
import './syntaxWord.css'

/** One letter: its strokes, drawn from x = 0, and how far its ink reaches to the left and right of that. */
export type Letter = readonly [path: string, left: number, right: number]
export type Letters = Record<'y' | 'n' | 't' | 'a' | 'x', Letter>

/**
 * The other five letters of the name, made of the S's own parts: its one stroke, its bend of 7.25 and its straight cuts,
 * on its baseline. The tail of the y is the lower hook of the S, and the x is its two hooks back to back.
 */
export const LETTERS: Letters = {
  y: ['M0 21.25V28.75a7.25 7.25 0 0 0 7.25 7.25H18.5M18.5 21.25V45a7.25 7.25 0 0 1-7.25 7.25H2', -4.25, 22.75],
  n: ['M0 21.25V50.75M0 25.5H11.25a7.25 7.25 0 0 1 7.25 7.25V50.75', -4.25, 22.75],
  t: ['M0 13.25V39.25a7.25 7.25 0 0 0 7.25 7.25H12M-8 25.5H12', -8, 12],
  a: ['M18.5 21.25V50.75M18.5 25.5H7.25a7.25 7.25 0 0 0-7.25 7.25V39.25a7.25 7.25 0 0 0 7.25 7.25H18.5', -4.25, 22.75],
  x: ['M0 25.5H5.5a7.25 7.25 0 0 1 7.25 7.25V39.25a7.25 7.25 0 0 1-7.25 7.25H0M25.5 25.5H20a7.25 7.25 0 0 0-7.25 7.25V39.25a7.25 7.25 0 0 0 7.25 7.25H25.5', 0, 25.5],
}

/** The room before each letter, by eye: two straight sides stand further apart than two that open to each other. */
export const ROOM: Record<keyof Letters, number> = { y: 4.6, n: 5.6, t: 4, a: 4, x: 5 }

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
  room?: Record<keyof Letters, number>
}

/** Syntax, drawn. `--mark-size` is the size of its S, so it takes the place of the S alone wherever that stands. */
export function SyntaxWord({ className, noS = false, letters = LETTERS, room = ROOM }: SyntaxWordProps) {
  let at = S_ENDS
  const placed = (['y', 'n', 't', 'a', 'x'] as const).map((name, i) => {
    const [path, left, right] = letters[name]
    const x = at + room[name] - left
    at = x + right
    return { name, path, x, i }
  })
  const wide = at - START
  return (
    <svg
      className={className ? `sx-word ${className}` : 'sx-word'}
      style={{ '--word-ratio': wide / BOX } as CSSProperties}
      viewBox={`${START} ${START} ${wide} ${BOX}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={SYNTAX_S.stroke}
      aria-hidden="true"
      focusable="false"
    >
      {!noS && <path d={SYNTAX_S.path} />}
      {placed.map(({ name, path, x, i }) => (
        <g key={name} data-letter={name} style={{ '--i': i } as CSSProperties}>
          <path d={path} transform={`translate(${x.toFixed(2)} 0)`} />
        </g>
      ))}
    </svg>
  )
}
