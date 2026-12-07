import { useEffect, useState } from 'react'

export type CourseCoverArtKind =
  | 'analytic-geometry'
  | 'thinking-in-code'
  | 'algebra'
  | 'geometry'
  | 'probability'
  | 'logic'
  | 'circuits'
  | 'calculus'

export interface CourseCoverProps {
  courseId: string
  name: string
  color?: string | null
  artKind?: CourseCoverArtKind | null
  hasArtwork?: boolean
  /** Fraction between 0 and 1. Shown only when showProgressLine is true. */
  progressRatio?: number
  /** Optional starting fraction when returning from a just-finished lesson. */
  animateFromRatio?: number | null
  showProgressLine?: boolean
  dimmed?: boolean
  size?: 'lead' | 'card'
}

const NEUTRAL_COVER_COLOR = '#4B5563'

export function inferCoverArtKind(courseId: string): CourseCoverArtKind {
  const id = courseId.toLowerCase()
  if (id.includes('mpm2d') || id.includes('analytic') || id.includes('coordinate')) {
    return 'analytic-geometry'
  }
  if (id.includes('thinking-in-code') || id.includes('python') || id.includes('coding') || id.includes('algorithm')) {
    return 'thinking-in-code'
  }
  if (id.includes('probab') || id.includes('stat') || id.includes('data') || id.includes('regression')) {
    return 'probability'
  }
  if (id.includes('circuit') || id.includes('quantum') || id.includes('computer') || id.includes('ai')) {
    return 'circuits'
  }
  if (id.includes('logic') || id.includes('puzzle') || id.includes('truth')) {
    return 'logic'
  }
  if (id.includes('calc') || id.includes('limit') || id.includes('deriv') || id.includes('trig') || id.includes('curve')) {
    return 'calculus'
  }
  if (id.includes('geom') || id.includes('vector') || id.includes('transform') || id.includes('polar')) {
    return 'geometry'
  }
  return 'algebra'
}

export function inferCourseColor(courseId: string, explicitColor?: string | null): string {
  if (explicitColor && explicitColor.trim()) return explicitColor.trim()
  switch (inferCoverArtKind(courseId)) {
    case 'analytic-geometry':
      return '#2563EB'
    case 'thinking-in-code':
      return '#7C3AED'
    case 'probability':
      return '#D97706'
    case 'circuits':
      return '#0891B2'
    case 'logic':
      return '#4F46E5'
    case 'calculus':
      return '#DC2626'
    case 'geometry':
      return '#059669'
    case 'algebra':
    default:
      return '#2563EB'
  }
}

function CoverArtwork({ kind, baseColor }: { kind: CourseCoverArtKind; baseColor: string }) {
  switch (kind) {
    case 'analytic-geometry':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <rect x="0" y="0" width="320" height="240" fill="#0F172A" fillOpacity="0.16" />
          {/* Coordinate grid */}
          <g stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5">
            <line x1="64" y1="0" x2="64" y2="240" />
            <line x1="128" y1="0" x2="128" y2="240" />
            <line x1="192" y1="0" x2="192" y2="240" />
            <line x1="256" y1="0" x2="256" y2="240" />
            <line x1="0" y1="48" x2="320" y2="48" />
            <line x1="0" y1="96" x2="320" y2="96" />
            <line x1="0" y1="144" x2="320" y2="144" />
            <line x1="0" y1="192" x2="320" y2="192" />
          </g>
          {/* Main axes */}
          <line x1="64" y1="22" x2="64" y2="218" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="26" y1="192" x2="294" y2="192" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
          {/* Slope right triangle */}
          <polygon points="104,166 232,166 232,74" fill="#FACC15" fillOpacity="0.24" />
          <polyline
            points="104,166 232,166 232,74"
            fill="none"
            stroke="#FDE047"
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeDasharray="7 6"
          />
          <rect x="216" y="150" width="16" height="16" fill="none" stroke="#FDE047" strokeWidth="2.5" />
          {/* Perpendicular bisector accent arc */}
          <circle cx="168" cy="120" r="68" fill="none" stroke="#93C5FD" strokeOpacity="0.35" strokeWidth="2.5" />
          {/* Line through points */}
          <line x1="56" y1="201" x2="280" y2="39" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
          {/* Plotted points + midpoint */}
          <circle cx="104" cy="166" r="10" fill="#FACC15" stroke="#1E3A8A" strokeWidth="3.5" />
          <circle cx="168" cy="120" r="9" fill="#34D399" stroke="#1E3A8A" strokeWidth="3.5" />
          <circle cx="232" cy="74" r="10" fill="#FACC15" stroke="#1E3A8A" strokeWidth="3.5" />
        </svg>
      )

    case 'thinking-in-code':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <rect width="320" height="240" fill="#1E103C" fillOpacity="0.22" />
          {/* Modular 4x3 puzzle grid */}
          <g fill="#FFFFFF" fillOpacity="0.14">
            <rect x="44" y="34" width="50" height="50" rx="12" />
            <rect x="106" y="34" width="50" height="50" rx="12" />
            <rect x="168" y="34" width="50" height="50" rx="12" />
            <rect x="230" y="34" width="50" height="50" rx="12" />
            <rect x="44" y="96" width="50" height="50" rx="12" />
            <rect x="106" y="96" width="50" height="50" rx="12" />
            <rect x="168" y="96" width="50" height="50" rx="12" />
            <rect x="230" y="96" width="50" height="50" rx="12" />
            <rect x="44" y="158" width="50" height="50" rx="12" />
            <rect x="106" y="158" width="50" height="50" rx="12" />
            <rect x="168" y="158" width="50" height="50" rx="12" />
            <rect x="230" y="158" width="50" height="50" rx="12" />
          </g>
          {/* Active tiles */}
          <rect x="44" y="158" width="50" height="50" rx="12" fill="#FDE047" />
          <rect x="106" y="158" width="50" height="50" rx="12" fill="#C4B5FD" fillOpacity="0.55" />
          <rect x="106" y="96" width="50" height="50" rx="12" fill="#C4B5FD" fillOpacity="0.65" />
          <rect x="168" y="96" width="50" height="50" rx="12" fill="#C4B5FD" fillOpacity="0.75" />
          <rect x="230" y="96" width="50" height="50" rx="12" fill="#C4B5FD" fillOpacity="0.85" />
          <rect x="230" y="34" width="50" height="50" rx="12" fill="#34D399" />
          {/* Command path */}
          <path
            d="M69 183 H131 V121 H255 V59"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="69" cy="183" r="8" fill="#4C1D95" />
          <polygon points="255,46 266,64 244,64" fill="#064E3B" />
        </svg>
      )

    case 'geometry':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <circle cx="242" cy="64" r="96" fill="#34D399" fillOpacity="0.26" />
          <circle cx="88" cy="196" r="82" fill="#064E3B" fillOpacity="0.32" />
          <polygon points="62,188 158,42 258,188" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="160" cy="140" r="48" fill="#FDE047" fillOpacity="0.28" stroke="#FDE047" strokeWidth="3.5" />
          <line x1="158" y1="42" x2="158" y2="188" stroke="#A7F3D0" strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="158" cy="42" r="8" fill="#FFFFFF" />
          <circle cx="62" cy="188" r="8" fill="#FDE047" />
          <circle cx="258" cy="188" r="8" fill="#FDE047" />
        </svg>
      )

    case 'probability':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <circle cx="264" cy="48" r="88" fill="#FDE68A" fillOpacity="0.22" />
          <g fill="#FFFFFF" fillOpacity="0.22">
            <rect x="44" y="152" width="34" height="52" rx="8" />
            <rect x="88" y="114" width="34" height="90" rx="8" />
            <rect x="132" y="72" width="34" height="132" rx="8" fillOpacity="0.88" fill="#FEF3C7" />
            <rect x="176" y="96" width="34" height="108" rx="8" fillOpacity="0.62" />
            <rect x="220" y="138" width="34" height="66" rx="8" />
            <rect x="264" y="168" width="22" height="36" rx="8" />
          </g>
          <path
            d="M32 184 C88 178, 114 54, 152 54 C190 54, 214 176, 288 184"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="149" cy="54" r="9" fill="#92400E" stroke="#FFFFFF" strokeWidth="3.5" />
        </svg>
      )

    case 'circuits':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <rect width="320" height="240" fill="#083344" fillOpacity="0.25" />
          <path d="M24 72 H104 L132 100 H214" fill="none" stroke="#A5F3FC" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 168 H118 L146 140 H214" fill="none" stroke="#A5F3FC" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M254 120 H298" fill="none" stroke="#FDE047" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="196" y="78" width="66" height="84" rx="18" fill="#FFFFFF" fillOpacity="0.18" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="229" cy="120" r="16" fill="#FDE047" />
          <circle cx="64" cy="72" r="8" fill="#FFFFFF" />
          <circle cx="64" cy="168" r="8" fill="#34D399" />
        </svg>
      )

    case 'logic':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <circle cx="122" cy="120" r="68" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="198" cy="120" r="68" fill="#FDE047" fillOpacity="0.24" stroke="#FDE047" strokeWidth="4" />
          <circle cx="160" cy="120" r="18" fill="#FFFFFF" />
          <circle cx="94" cy="96" r="9" fill="#A5B4FC" />
          <circle cx="226" cy="144" r="9" fill="#34D399" />
        </svg>
      )

    case 'calculus':
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <rect width="320" height="240" fill="#450A0A" fillOpacity="0.18" />
          <path d="M40 194 C88 188, 108 66, 168 66 C228 66, 240 144, 286 48 L286 194 Z" fill="#FECACA" fillOpacity="0.22" />
          <line x1="36" y1="194" x2="292" y2="194" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2.5" />
          <path d="M36 194 C88 188, 108 66, 168 66 C228 66, 240 144, 286 48" fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="94" y1="126" x2="230" y2="30" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="144" cy="91" r="10" fill="#FDE047" stroke="#7F1D1D" strokeWidth="3.5" />
        </svg>
      )

    case 'algebra':
    default:
      return (
        <svg
          className="sx-cover-svg"
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <rect width="320" height="240" fill={baseColor} />
          <circle cx="60" cy="56" r="84" fill="#93C5FD" fillOpacity="0.22" />
          <circle cx="274" cy="196" r="90" fill="#1E3A8A" fillOpacity="0.3" />
          <line x1="56" y1="146" x2="264" y2="94" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
          <polygon points="160,126 192,194 128,194" fill="#FDE047" />
          <circle cx="88" cy="112" r="24" fill="#FFFFFF" fillOpacity="0.92" />
          <rect x="210" y="48" width="44" height="44" rx="10" fill="#34D399" />
          <circle cx="160" cy="120" r="8" fill="#1E3A8A" />
        </svg>
      )
  }
}

export function CourseCover({
  courseId,
  name,
  color,
  artKind,
  hasArtwork = true,
  progressRatio = 0,
  animateFromRatio = null,
  showProgressLine = false,
  dimmed = false,
  size = 'card',
}: CourseCoverProps) {
  const resolvedColor = hasArtwork
    ? inferCourseColor(courseId, color)
    : color && color.trim()
      ? color.trim()
      : NEUTRAL_COVER_COLOR
  const resolvedArtKind = artKind ?? inferCoverArtKind(courseId)
  const clampedTarget = Math.max(0, Math.min(1, progressRatio))

  const [displayRatio, setDisplayRatio] = useState<number>(() =>
    animateFromRatio !== null ? Math.max(0, Math.min(1, animateFromRatio)) : clampedTarget,
  )

  useEffect(() => {
    if (animateFromRatio === null) {
      setDisplayRatio(clampedTarget)
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setDisplayRatio(clampedTarget)
      return
    }
    setDisplayRatio(Math.max(0, Math.min(1, animateFromRatio)))
    const raf = requestAnimationFrame(() => {
      setDisplayRatio(clampedTarget)
    })
    return () => cancelAnimationFrame(raf)
  }, [animateFromRatio, clampedTarget])

  const firstLetter = (name.trim().charAt(0) || '?').toUpperCase()

  return (
    <div
      className={`sx-course-cover sx-course-cover-${size}`}
      data-dimmed={dimmed || undefined}
      data-has-progress={showProgressLine || undefined}
      data-testid={size === 'lead' ? 'lead-cover' : undefined}
    >
      <div className="sx-course-cover-art">
        {hasArtwork ? (
          <CoverArtwork kind={resolvedArtKind} baseColor={resolvedColor} />
        ) : (
          <div
            className="sx-course-cover-plain"
            style={{ backgroundColor: resolvedColor }}
            aria-hidden="true"
            data-testid="plain-letter-cover"
          >
            <span className="sx-course-cover-letter">{firstLetter}</span>
          </div>
        )}
      </div>

      {showProgressLine && (
        <div className="sx-course-progress-band" aria-hidden="true">
          <div
            className="sx-course-progress-fill"
            style={{
              width: `${Math.round(displayRatio * 100)}%`,
              backgroundColor: resolvedColor,
            }}
          />
        </div>
      )}
    </div>
  )
}
