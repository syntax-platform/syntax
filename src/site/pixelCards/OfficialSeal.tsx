import { useId } from 'react'

export interface OfficialSealProps {
  /** 'syntax' for Official Syntax Lessons, 'school' for an Official School on Syntax. */
  kind?: 'syntax' | 'school'
  /** Ring label text when rendered at stamp size (default derived from kind and schoolName). */
  ringText?: string
  /** School name used when kind === 'school' (e.g. 'The Study Academy'). */
  schoolName?: string
  /** School monogram shown in the centre when kind === 'school' (e.g. 'SA'). */
  schoolMark?: string
  /** Pixel diameter of the circular seal. Below 56px renders the crisp compact stamp. */
  size?: number
  className?: string
}

/**
 * Shared Official Seal printed on collector cards (front corner and back footer)
 * and stamped beside Sema at the end of onboarding (AGREED.md section 1 and R9).
 */
export function OfficialSeal({
  kind = 'syntax',
  ringText,
  schoolName = 'The Study Academy',
  schoolMark = 'SA',
  size = 120,
  className,
}: OfficialSealProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const topArcId = `sx-seal-top-${uid}`
  const botArcId = `sx-seal-bot-${uid}`

  const isSchool = kind === 'school'
  const label =
    ringText ??
    (isSchool ? `${schoolName} · Official School on Syntax` : 'Official Syntax Lessons')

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
        {isSchool ? (
          <text
            x="18"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="800"
            letterSpacing="-0.03em"
            fontFamily="var(--sx-font-sans, system-ui, sans-serif)"
          >
            {schoolMark}
          </text>
        ) : (
          <path
            d="M12.2 18.4L16.1 22.2L24.2 14.1"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    )
  }

  const topText = isSchool ? schoolName.toUpperCase() : 'OFFICIAL SYNTAX'
  const bottomText = isSchool ? 'OFFICIAL SCHOOL ON SYNTAX' : 'OFFICIAL LESSONS'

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
      {isSchool ? (
        <g>
          <path
            d="M47 45C47 43.9 47.9 43 49 43H71C72.1 43 73 43.9 73 45V58.5C73 66 67.4 71.2 60 74C52.6 71.2 47 66 47 58.5V45Z"
            fill="#256CEB"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M60 54C57.8 52.3 54.8 51.6 51.8 52V61.6C54.8 61.2 57.8 62 60 63.8C62.2 62 65.2 61.2 68.2 61.6V52C65.2 51.6 62.2 52.3 60 54Z"
            fill="#FFFFFF"
          />
          <path d="M60 53.8V63.8" stroke="#1D5FD6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      ) : (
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
      )}
    </svg>
  )
}
