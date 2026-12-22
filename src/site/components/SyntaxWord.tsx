import { useId, type CSSProperties } from 'react'
import { SYNTAX_S } from './SyntaxLogo'
import './syntaxWord.css'

/** One letter: its shape, drawn from x = 0 on the S's own height, how far its ink reaches, and the room before it, by eye. */
interface Letter {
  shape: string
  left: number
  right: number
  room: number
}

/**
 * The other five letters of the name. n, t and a are upright strokes as heavy as the S with one round outer shoulder and
 * straight cuts (the owner picked the a). The y and the x are one drawing and its mirror image: one long stroke runs
 * through in front, and the other is cut beside it by the same thin gap.
 */
const LETTERS: Record<'y' | 'n' | 't' | 'a' | 'x', Letter> = {
  y: { shape: 'M18.6 17.5L29 17.5L5.45 59.6L-4.95 59.6ZM0 17.5L10.4 17.5L12.7 21.61L7.5 30.91Z', left: -0.35, right: 29, room: 2 },
  n: { shape: 'M0 17.5H14a11 11 0 0 1 11 11V50.75H16.5V28.2a3 3 0 0 0-3-3H8.5V50.75H0Z', left: 0, right: 25, room: 2.6 },
  t: { shape: 'M0 12H8.5V17.5H15V25.2H8.5V40.05a3 3 0 0 0 3 3H15V50.75H11a11 11 0 0 1-11-11V25.2H-6V17.5H0Z', left: -6, right: 15, room: 4.2 },
  a: { shape: 'M2 17.5H15.5a11 11 0 0 1 11 11V50.75H8.5a8.5 8.5 0 0 1-8.5-8.5V38.5a8 8 0 0 1 8-8H18V27.6a2.5 2.5 0 0 0-2.5-2.5H2ZM18 36.3H10.6a2.2 2.2 0 0 0-2.2 2.2V41.75a2.2 2.2 0 0 0 2.2 2.2H18Z', left: 0, right: 26.5, room: 3.2 },
  x: { shape: 'M0 17.5L10.4 17.5L29 50.75L18.6 50.75ZM29 17.5L18.6 17.5L16.3 21.61L21.5 30.91ZM0 50.75L10.4 50.75L12.7 46.64L7.5 37.34Z', left: 0, right: 29, room: 2.2 },
}

/** The S's box starts here, and its ink ends there (SYNTAX_S). */
const START = 13
const S_ENDS = 50.25
/** Its box is this large. */
const BOX = 38
const placed = (() => {
  let at = S_ENDS
  return (['y', 'n', 't', 'a', 'x'] as const).map(name => {
    const { left, right, room, shape } = LETTERS[name]
    const x = at + room - left
    at = x + right
    return { name, shape, x }
  })
})()
const WIDE = placed.at(-1)!.x + LETTERS.x.right - START

export interface SyntaxWordProps {
  className?: string
  /** Light crosses it once. */
  glint?: boolean
}

/** Syntax, drawn as the S and its trailing letters so the corner S can morph cleanly into the wordmark. */
export function SyntaxWord({ className, glint = false }: SyntaxWordProps) {
  const id = useId()
  const letters = placed.map(({ name, shape, x }) => <path key={name} d={shape} transform={`translate(${x.toFixed(2)} 0)`} />)
  return (
    <span
      className={className ? `sx-word ${className}` : 'sx-word'}
      style={{ '--word-ratio': WIDE / BOX, '--tail-ratio': (WIDE - BOX) / BOX } as CSSProperties}
      data-glint={glint || undefined}
      aria-hidden="true"
    >
      <svg className="sx-word-s" viewBox={`${START} ${START} ${BOX} ${BOX}`} fill="none" focusable="false">
        <path d={SYNTAX_S.path} stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />
      </svg>
      <svg className="sx-word-tail" viewBox={`${START + BOX} ${START} ${WIDE - BOX} ${BOX}`} fill="currentColor" focusable="false">
        {letters}
        {glint && (
          <>
            <clipPath id={id}>{letters}</clipPath>
            <g clipPath={`url(#${id})`}><path className="sx-word-glint" d="M19 0h9L-12 70h-9Z" /></g>
          </>
        )}
      </svg>
    </span>
  )
}
