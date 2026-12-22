import { useId, type CSSProperties } from 'react'
import { SYNTAX_S } from './SyntaxLogo'
import './syntaxWord.css'

/** One letter: its shape, drawn from x = 0 on the S's own height, how far its ink reaches, and the room before it, by eye. */
interface Letter {
  shape: string
  left: number
  right: number
  room: number
  /** The line down the middle of its strokes, for writing it. */
  line: string
}

/**
 * The other five letters of the name. n, t and a are upright strokes as heavy as the S with one round outer shoulder and
 * straight cuts (the owner picked the a). The y and the x are one drawing and its mirror image: one long stroke runs
 * through in front, and the other is cut beside it by the same thin gap.
 */
const LETTERS: Record<'y' | 'n' | 't' | 'a' | 'x', Letter> = {
  y: { shape: 'M18.6 17.5L29 17.5L5.45 59.6L-4.95 59.6ZM0 17.5L10.4 17.5L12.7 21.61L7.5 30.91Z', left: -0.35, right: 29, room: 2, line: 'M25 15L-1 61M4 15L12 30' },
  n: { shape: 'M0 17.5H14a11 11 0 0 1 11 11V50.75H16.5V28.2a3 3 0 0 0-3-3H8.5V50.75H0Z', left: 0, right: 25, room: 2.6, line: 'M4.25 52V21.4H13.5a7.2 7.2 0 0 1 7.2 7.2V52' },
  t: { shape: 'M0 12H8.5V17.5H15V25.2H8.5V40.05a3 3 0 0 0 3 3H15V50.75H11a11 11 0 0 1-11-11V25.2H-6V17.5H0Z', left: -6, right: 15, room: 4.2, line: 'M4.25 11V40a7 7 0 0 0 7 7H16M-7 21.4H16' },
  a: { shape: 'M2 17.5H15.5a11 11 0 0 1 11 11V50.75H8.5a8.5 8.5 0 0 1-8.5-8.5V38.5a8 8 0 0 1 8-8H18V27.6a2.5 2.5 0 0 0-2.5-2.5H2ZM18 36.3H10.6a2.2 2.2 0 0 0-2.2 2.2V41.75a2.2 2.2 0 0 0 2.2 2.2H18Z', left: 0, right: 26.5, room: 3.2, line: 'M1 21.3H15.5a6.75 6.75 0 0 1 6.75 6.75V52M24 33.4H8.4a4.2 4.2 0 0 0-4.2 4.2V42a5 5 0 0 0 5 5H24' },
  x: { shape: 'M0 17.5L10.4 17.5L29 50.75L18.6 50.75ZM29 17.5L18.6 17.5L16.3 21.61L21.5 30.91ZM0 50.75L10.4 50.75L12.7 46.64L7.5 37.34Z', left: 0, right: 29, room: 2.2, line: 'M4 15L25.5 53M25 15L17 30M4 53L12 38' },
}

/** The S's box starts here, and its ink ends there (SYNTAX_S). */
const START = 13
const S_ENDS = 50.25
/** Its box is this large. */
const BOX = 38
/** How far the word's own diagonal, the long stroke of its y, goes sideways for each step down. */
export const SLANT = 23.55 / 42.1

const placed = (() => {
  let at = S_ENDS
  return (['y', 'n', 't', 'a', 'x'] as const).map(name => {
    const { left, right, room, shape, line } = LETTERS[name]
    const x = at + room - left
    at = x + right
    return { name, shape, line, x, middle: x + (left + right) / 2 }
  })
})()
const WIDE = placed.at(-1)!.x + LETTERS.x.right - START

/** The S cut through its middle stroke, as it comes apart everywhere. */
const S_HALVES = { left: 'M46 17.5H25.25a7.25 7.25 0 0 0 0 14.5H32.15', right: 'M18 46.5H38.75a7.25 7.25 0 0 0 0-14.5H31.85' } as const

/** Everything on one side of a line through (x, 34) along the word's diagonal; the two sides overlap by a hair. */
const beside = (x: number, side: 1 | -1) => {
  const at = (y: number) => (x - side * 0.15 - (y - 34) * SLANT).toFixed(2)
  const far = (x + side * 80).toFixed(2)
  return `M${at(0)} 0L${at(70)} 70H${far}V0Z`
}

export type Made = 'cut' | 'halves' | 'drawn'

export interface SyntaxWordProps {
  className?: string
  /** Not there: its letters are made one after the other when it comes in, and go the same way when it leaves. */
  out?: boolean
  made?: Made
  /** Light crosses it once, when its last letter stands. */
  glint?: boolean
}

/** Syntax, drawn. `--mark-size` is the size of its S. */
export function SyntaxWord({ className, out = false, made = 'halves', glint = false }: SyntaxWordProps) {
  const id = useId()
  const part = (name: string, i: number, shape: { fill: string } | { stroke: string }, line: string, middle: number, x = 0) => {
    const ink = 'fill' in shape ? <path d={shape.fill} transform={`translate(${x.toFixed(2)} 0)`} /> : <path d={shape.stroke} fill="none" stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />
    return (
      <g key={name} className="sx-word-part" data-part={name} style={{ '--i': i } as CSSProperties}>
        {made === 'cut' && <g clipPath={`url(#${id}floor)`}><g className="sx-word-ink">{ink}</g></g>}
        {made === 'halves' && (name === 'S'
          ? (['left', 'right'] as const).map(side => (
            <g key={side} className="sx-word-ink" data-half={side}><path d={S_HALVES[side]} fill="none" stroke="currentColor" strokeWidth={SYNTAX_S.stroke} /></g>
          ))
          : (['left', 'right'] as const).map(side => (
            <g key={side} className="sx-word-ink" data-half={side}>
              <clipPath id={`${id}${name}${side}`}><path d={beside(middle, side === 'left' ? -1 : 1)} /></clipPath>
              <g clipPath={`url(#${id}${name}${side})`}>{ink}</g>
            </g>
          )))}
        {made === 'drawn' && (
          <>
            {name !== 'S' && <clipPath id={`${id}${name}`}>{ink}</clipPath>}
            <g clipPath={name === 'S' ? undefined : `url(#${id}${name})`}>
              <path className="sx-word-ink" d={line} transform={`translate(${x.toFixed(2)} 0)`} pathLength={1} fill="none" stroke="currentColor" strokeWidth={name === 'S' ? SYNTAX_S.stroke : 12.5} />
            </g>
          </>
        )}
      </g>
    )
  }
  return (
    <svg
      className={className ? `sx-word ${className}` : 'sx-word'}
      style={{ '--word-ratio': WIDE / BOX } as CSSProperties}
      viewBox={`${START} ${START} ${WIDE} ${BOX}`}
      fill="currentColor"
      data-made={made}
      data-out={out || undefined}
      data-glint={glint || undefined}
      aria-hidden="true"
      focusable="false"
    >
      {made === 'cut' && <clipPath id={`${id}floor`}><path d="M-60 0H400V51H105.5L98 64H60L68 51H-60Z" /></clipPath>}
      {part('S', 0, { stroke: SYNTAX_S.path }, SYNTAX_S.path, 32)}
      {placed.map(({ name, shape, line, x, middle }, i) => part(name, i + 1, { fill: shape }, line, middle, x))}
      <clipPath id={`${id}all`}>
        {placed.map(({ name, shape, x }) => <path key={name} d={shape} transform={`translate(${x.toFixed(2)} 0)`} />)}
        <path d="M46 13.25H25.25a11.5 11.5 0 0 0 0 23H38.75a3 3 0 0 1 0 6H18V50.75H38.75a11.5 11.5 0 0 0 0-23H25.25a3 3 0 0 1 0-6H46z" />
      </clipPath>
      <g clipPath={`url(#${id}all)`}>
        <path className="sx-word-glint" d={`M${SLANT * 34} 0h15L${15 - SLANT * 36} 70h-15Z`} />
      </g>
    </svg>
  )
}
