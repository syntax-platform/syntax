import type { Ref } from 'react'
import { SYNTAX_S } from '../components/SyntaxLogo'
import './theS.css'

/** SYNTAX_S cut through its middle: two hooks, each the other one turned half round. */
const HALVES = {
  left: 'M46 17.5H25.25a7.25 7.25 0 0 0 0 14.5H32.15',
  right: 'M18 46.5H38.75a7.25 7.25 0 0 0 0-14.5H31.85',
} as const

/**
 * The S with nothing behind it, in the colour of the words around it. It is two pieces, so it can open: Home slides them
 * apart and its places stand between them. `--mark-size` is its width.
 */
export function TheS({ ref, className }: { ref?: Ref<HTMLSpanElement>; className?: string }) {
  return (
    <span ref={ref} className={className ? `sx-s ${className}` : 'sx-s'} aria-hidden="true">
      {(['left', 'right'] as const).map(side => (
        <svg key={side} className="sx-s-half" data-half={side} viewBox="13 13 38 38" fill="none" focusable="false">
          <path d={HALVES[side]} stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />
        </svg>
      ))}
    </span>
  )
}
