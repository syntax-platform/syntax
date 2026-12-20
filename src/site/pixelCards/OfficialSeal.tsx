import { useId } from 'react'

export interface OfficialSealProps {
  /** Ring label, for screen readers. */
  ringText?: string
  /** Pixel diameter of the circular seal. Below 56px renders the crisp compact stamp. */
  size?: number
  className?: string
}

/**
 * Shared Official Seal printed on collector cards (front corner and back footer)
 * for Syntax's own lessons.
 */
export function OfficialSeal({
  ringText,
  size = 120,
  className,
}: OfficialSealProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const topArcId = `sx-seal-top-${uid}`
  const botArcId = `sx-seal-bot-${uid}`

  const label = ringText ?? 'Official Syntax Lessons'

  if (size < 56) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        role="img"
        aria-label={label}
        className={className ? `sx-official-seal is-compact ${className}` : 'sx-official-seal is-compact'}
      >
        <circle cx="18" cy="18" r="16.5" fill="#1D5FD6" stroke="#133D91" strokeWidth="1.5" />
        <circle cx="18" cy="18" r="13.2" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.1" strokeDasharray="2.2 2" />
        <path
          d="M12.2 18.4L16.1 22.2L24.2 14.1"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  const topText = 'OFFICIAL SYNTAX'
  const bottomText = 'OFFICIAL LESSONS'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={label}
      className={className ? `sx-official-seal ${className}` : 'sx-official-seal'}
    >
      <defs>
        <path id={topArcId} d="M 18,62 A 42,42 0 0,1 102,62" />
        <path id={botArcId} d="M 12,56 A 48,48 0 0,0 108,56" />
      </defs>
      {/* Outer stamp border */}
      <circle cx="60" cy="60" r="57" fill="#1D5FD6" stroke="#133D91" strokeWidth="3" />
      <circle cx="60" cy="60" r="51.5" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="1.4" strokeDasharray="3.5 3" />
      <circle cx="60" cy="60" r="32.5" fill="#174EB5" stroke="#7DD3FC" strokeWidth="1.9" />

      {/* Curved stamp lettering */}
      <text
        fill="#FFFFFF"
        fontSize="8.4"
        fontWeight="800"
        letterSpacing="1.35"
        fontFamily="var(--sx-font-sans, system-ui, sans-serif)"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          {topText}
        </textPath>
      </text>
      <text
        fill="#E0ECFF"
        fontSize="6.8"
        fontWeight="800"
        letterSpacing="0.85"
        fontFamily="var(--sx-font-sans, system-ui, sans-serif)"
      >
        <textPath href={`#${botArcId}`} startOffset="50%" textAnchor="middle">
          {bottomText}
        </textPath>
      </text>

      {/* Centre emblem */}
        <g>
          {/* Crisp verified check inside a soft inner ring */}
          <path
            d="M46.5 60.5L55.5 69.5L74.5 50.5"
            stroke="#FFFFFF"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
    </svg>
  )
}
