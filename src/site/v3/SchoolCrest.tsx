import type { CSSProperties } from 'react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { DemoSchool } from './demoData'

/**
 * Shared school shield crest with monogram.
 * The Study Academy wears a crisp deep-cobalt shield with an SA monogram and inner ridge;
 * other schools wear the same clean shield silhouette in their own colour.
 * Scales cleanly from 15px in the tab bar up to 96px in onboarding.
 */
export function SchoolCrest({
  school,
  size = 20,
  className,
}: {
  school: Pick<DemoSchool, 'mark' | 'colour'>
  size?: number
  className?: string
}) {
  const isStudyAcademy = school.mark === 'SA'
  const pair = COURSE_HUE_LINE_COLORS[school.colour]
  const fill = isStudyAcademy ? '#1d5fd6' : pair.light
  const stroke = isStudyAcademy ? '#143f94' : pair.dark
  const ridge = isStudyAcademy ? '#7dd3fc' : 'rgba(255, 255, 255, 0.45)'
  const letters = (school.mark || 'S').slice(0, 2).toUpperCase()
  const fontSize = letters.length > 1 ? 17.5 : 20

  return (
    <span
      className={`sx-school-mark${isStudyAcademy ? ' sx-school-mark-sa' : ''}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      style={
        {
          width: `${size}px`,
          height: `${size}px`,
          padding: 0,
          background: 'transparent',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          lineHeight: 0,
        } as CSSProperties
      }
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: 'block' }}
      >
        {/* Outer heraldic shield */}
        <path
          d="M24 3.5L40.5 9.2C41.4 9.5 42 10.3 42 11.3V22.8C42 33.4 34.4 40.9 24.8 44.3C24.3 44.5 23.7 44.5 23.2 44.3C13.6 40.9 6 33.4 6 22.8V11.3C6 10.3 6.6 9.5 7.5 9.2L24 3.5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Crisp inner highlight ridge */}
        <path
          d="M24 7.6L38 12.4V22.7C38 31.1 31.9 37.3 24 40.3C16.1 37.3 10 31.1 10 22.7V12.4L24 7.6Z"
          stroke={ridge}
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeOpacity="0.85"
        />
        {/* Clean geometric monogram */}
        <text
          x="24"
          y="29.2"
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          fontSize={fontSize}
          fontWeight="800"
          letterSpacing="-0.6"
        >
          {letters}
        </text>
      </svg>
    </span>
  )
}
