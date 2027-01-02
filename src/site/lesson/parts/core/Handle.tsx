// The one thing a learner takes hold of, in every lesson part: a round disc with a coloured heart. At rest the heart is
// what the eye finds first. Pressed, it fills the disc. Checked, the disc is gone and the heart stays where the answer stands.
import type { HTMLAttributes, PointerEvent } from 'react'
import { usePressed, type Point } from './useHold'
import './handle.css'

/** How wide the disc is, in pixels: `--handle-wide` in handle.css. A finger may miss it by a little. */
export const HANDLE = 40

export type Way = 'x' | 'y' | 'both'

const Arrows = ({ way, turn }: { way: Way; turn?: number }) => way === 'both' ? null : (
  <svg viewBox="-20 -20 40 40" style={{ rotate: `${turn ?? (way === 'y' ? 90 : 0)}deg` }}><path d="M-13 -3.5l-3.5 3.5 3.5 3.5M13 -3.5l3.5 3.5-3.5 3.5" /></svg>
)

/** How it looks, for what listens to the finger by itself. Where nothing else says which way it goes, `way` does, and `turn` is how the line it goes along lies, in degrees. */
export function HandleFace({ way = 'both', turn, lean }: { way?: Way; turn?: number; lean?: Point }) {
  return <span className="sx-handle" aria-hidden="true" style={lean && (lean.x || lean.y) ? { transform: `translate(${lean.x}px, ${lean.y}px)` } : undefined}><b /><Arrows way={way} turn={turn} /><i /></span>
}

export interface HandleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  at?: Point
  way?: Way
  turn?: number
  lean?: Point
  /** It is in the hand or has the keyboard: what it does is being looked at. */
  held?: boolean
  /** Checked: it is where the answer stands, and cannot be moved any more. */
  locked?: boolean
}

/** The handle with its room for a finger, standing with its middle at `at`. */
export function Handle({ at, way, turn, lean, held, locked, style, onPointerDown, ...rest }: HandleProps) {
  const [pressed, press] = usePressed()
  return (
    <div
      {...rest}
      className="sx-hand"
      data-held={held || pressed || undefined}
      data-locked={locked || undefined}
      style={{ ...(at ? { transform: `translate(${at.x}px, ${at.y}px)` } : {}), ...style }}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => { if (locked || event.button > 0) return; press(); onPointerDown?.(event) }}
    >
      <HandleFace way={way} turn={turn} lean={lean} />
    </div>
  )
}
