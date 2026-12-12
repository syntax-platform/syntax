// Line drawings in Syntax blue: a ringed planet, a paper plane with its dotted trail, and sparkles.
// They are drawn in currentColor, so a parent sets the ink, and filled with --lp-sky-fill, so a planet
// or the plane hides the dotted lines behind it. All of them are decoration and hidden from screen readers.
import { useId, type CSSProperties } from 'react'

type ArtProps = { className?: string; style?: CSSProperties }

/** Diagonal hatching, the shading every drawing uses. */
function Hatch({ id }: { id: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(36)">
      <path d="M1.5 0v6" stroke="currentColor" strokeWidth="1.7" />
    </pattern>
  )
}

/** A planet with a tilted ring. The back half of the ring passes behind the planet. */
export function SkyPlanet({ className, style }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={className} style={style} viewBox="-86 -58 172 116" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <Hatch id={`h${id}`} />
        <clipPath id={`c${id}`}>
          <circle r="34" />
        </clipPath>
      </defs>
      <g transform="rotate(-20)" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
        <path d="M-70 0A70 15 0 0 1 70 0" />
        <circle r="34" fill="var(--lp-sky-fill, var(--sx-bg))" />
        <g clipPath={`url(#c${id})`} stroke="none">
          <rect x="-40" y="-40" width="80" height="80" fill={`url(#h${id})`} />
          <circle cx="-9" cy="-11" r="35" fill="var(--lp-sky-fill, var(--sx-bg))" />
        </g>
        <circle r="34" />
        <path d="M-22 -18Q-15 -27 -4 -30" />
        <path d="M-70 0A70 15 0 0 0 70 0" fill="none" />
        <path d="M-60 4A62 11 0 0 0 60 4" strokeWidth="1.6" opacity="0.7" />
      </g>
    </svg>
  )
}

/** A folded paper plane pointing up and to the right. */
function PlaneShape({ hatch }: { hatch: string }) {
  return (
    <g stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-58 -4L66 -44L-6 46L-17 15L-40 28L-33 2Z" fill="var(--lp-sky-fill, var(--sx-bg))" />
      <path d="M-40 28L-33 2L66 -44L-21 9Z" fill={`url(#${hatch})`} />
      <path d="M-17 15L-21 9L66 -44" />
    </g>
  )
}

/**
 * The paper plane and the dotted line it has flown, with one loop in it. The plane sits at the right
 * end of the drawing, so the element is placed by where the plane should be.
 */
export function SkyPlane({ className, style }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={className} style={style} viewBox="0 0 560 220" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <Hatch id={`p${id}`} />
      </defs>
      <path
        className="lp-sky-trail"
        d="M6 206C96 214 176 196 236 160C284 131 300 84 268 74C236 64 214 112 252 140C300 176 368 160 424 130"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="1 12"
        strokeLinecap="round"
      />
      <g className="lp-sky-plane-body">
        <g className="lp-sky-plane-loop">
          <g transform="translate(472 86) rotate(-14)">
            <PlaneShape hatch={`p${id}`} />
          </g>
        </g>
      </g>
    </svg>
  )
}

/** A four-pointed sparkle. */
export function SkySpark({ className, style }: ArtProps) {
  return (
    <svg className={className} style={style} viewBox="-20 -20 40 40" aria-hidden="true" focusable="false">
      <path d="M0 -18C2 -5 5 -2 18 0C5 2 2 5 0 18C-2 5 -5 2 -18 0C-5 -2 -2 -5 0 -18Z" fill="currentColor" />
    </svg>
  )
}

/** A small open ring, the dust between the bigger drawings. */
export function SkyDot({ className, style }: ArtProps) {
  return (
    <svg className={className} style={style} viewBox="-8 -8 16 16" fill="none" aria-hidden="true" focusable="false">
      <circle r="5" stroke="currentColor" strokeWidth="2.6" />
    </svg>
  )
}
