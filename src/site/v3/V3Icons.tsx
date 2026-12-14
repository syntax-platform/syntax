import type { SVGProps } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'

interface GlyphProps extends SVGProps<SVGSVGElement> {
  size?: number
}

/**
 * Hand-crafted geometric glyphs built for Syntax's tactile 3D interface.
 * Consistent 1.85px stroke weight, rounded joints, and subtle structural fills
 * instead of generic stock icons or AI clichés.
 */

export function EverythingGlyph({ size = 18, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <rect x="2.75" y="2.75" width="6" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.14" />
      <rect x="11.25" y="2.75" width="6" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
      <rect x="2.75" y="11.25" width="6" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.8" />
      <rect x="11.25" y="11.25" width="6" height="6" rx="1.8" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.14" />
    </svg>
  )
}

export function SubjectGlyph({ subject, size = 18, ...rest }: GlyphProps & { subject: string }) {
  const key = subject.trim().toLowerCase()

  if (key.includes('math')) {
    // Coordinate axes with a clean parabola curve
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
        <path d="M3.5 15.5H16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.45" />
        <path d="M10 3.5V16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.45" />
        <path d="M4.5 5.5C6.3 13 13.7 13 15.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="10" cy="11.15" r="1.65" fill="currentColor" />
      </svg>
    )
  }

  if (key.includes('science') || key.includes('physics') || key.includes('chem')) {
    // Clean orbital ring + core
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
        <ellipse cx="10" cy="10" rx="7.2" ry="3.2" transform="rotate(-32 10 10)" stroke="currentColor" strokeWidth="1.7" />
        <ellipse cx="10" cy="10" rx="7.2" ry="3.2" transform="rotate(32 10 10)" stroke="currentColor" strokeWidth="1.7" strokeOpacity="0.55" />
        <circle cx="10" cy="10" r="2.1" fill="currentColor" />
      </svg>
    )
  }

  if (key.includes('comput') || key.includes('code') || key.includes('logic')) {
    // Tactile logic node circuit
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
        <path d="M3.5 6.5H7.5L10.5 10H16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.5 13.5H7.5L10.5 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.55" />
        <circle cx="3.5" cy="6.5" r="1.6" fill="currentColor" />
        <circle cx="3.5" cy="13.5" r="1.6" fill="currentColor" fillOpacity="0.65" />
        <circle cx="16.5" cy="10" r="1.9" fill="currentColor" />
      </svg>
    )
  }

  if (key.includes('data') || key.includes('stat')) {
    // Clean three-column histogram
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
        <rect x="3" y="10.5" width="3.5" height="6" rx="1.1" fill="currentColor" fillOpacity="0.45" />
        <rect x="8.25" y="4" width="3.5" height="12.5" rx="1.1" fill="currentColor" />
        <rect x="13.5" y="7.5" width="3.5" height="9" rx="1.1" fill="currentColor" fillOpacity="0.72" />
      </svg>
    )
  }

  if (key.includes('english') || key.includes('read') || key.includes('writ')) {
    // Open book spread
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
        <path
          d="M10 5.5C8.5 4.2 6.2 3.8 3.5 4.2V14.8C6.2 14.4 8.5 14.8 10 16.1C11.5 14.8 13.8 14.4 16.5 14.8V4.2C13.8 3.8 11.5 4.2 10 5.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
          fill="currentColor"
          fillOpacity="0.1"
        />
        <path d="M10 5.5V16.1" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    )
  }

  return <EverythingGlyph size={size} {...rest} />
}

/** Stacked study-kit cards glyph for Bundles. */
export function BundleGlyph({ size = 18, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <path d="M5.5 4.25H14.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.48" />
      <path d="M4.25 7.25H15.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.72" />
      <rect x="3" y="10" width="14" height="6.75" rx="2.1" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.16" />
      <path d="M7.5 13.375H12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/** Collector card + ribbon glyph for Accolades (replaces Sparkles and plain Award). */
export function AccoladeGlyph({ size = 18, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <rect x="4" y="2.75" width="12" height="14.5" rx="2.5" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.12" />
      <circle cx="10" cy="8.5" r="2.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M7.2 13.75H12.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

/** Tactile interactive-slider motif for Empty Home "Add a Lesson" card. */
export function InteractiveLessonMotif({ size = 34, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" {...rest}>
      <rect x="3" y="5" width="30" height="20" rx="5" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
      <path d="M8 19C11.5 11.5 16.5 11.5 20 15C23 18 25.5 16 28 10.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="15" r="2.5" fill="currentColor" />
      <path d="M7 30H29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.38" />
      <path d="M7 30H19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="19" cy="30" r="3" fill="currentColor" />
    </svg>
  )
}

/** Tactile classroom motif for Empty Home "Join Your School" card. */
export function ClassroomMotif({ size = 34, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" {...rest}>
      <rect x="3.5" y="6" width="29" height="23" rx="5.5" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.08" />
      <path d="M3.5 14.5H32.5" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.45" />
      <path d="M8.5 10.25H16.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="26.5" cy="14.5" r="4" fill="var(--sx-tile-face, #ffffff)" stroke="currentColor" strokeWidth="2" />
      <path d="M8.5 20.5H19.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.6" />
      <path d="M8.5 24.5H15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.38" />
    </svg>
  )
}

/**
 * Subtle architectural SVG backdrop for Google Classroom-style class cards and hero banners.
 * Pure low-contrast line geometry in white so banner titles always stay legible.
 */
export function ClassBannerPattern({ colour, className }: { colour: CourseCoverHue; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 120"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      {colour === 'blue' && (
        // Coordinate grid + gentle sine/parabola arcs (Math)
        <g stroke="currentColor" strokeWidth="1.25">
          <path d="M180 0V120M220 0V120M260 0V120M300 0V120" strokeOpacity="0.16" />
          <path d="M150 30H320M150 60H320M150 90H320" strokeOpacity="0.16" />
          <path d="M160 108C195 28 245 28 290 92C302 108 312 102 320 84" strokeWidth="2.2" strokeOpacity="0.32" />
          <circle cx="220" cy="48" r="4.5" fill="currentColor" fillOpacity="0.34" stroke="none" />
          <circle cx="260" cy="64" r="3.5" fill="currentColor" fillOpacity="0.24" stroke="none" />
        </g>
      )}
      {colour === 'orange' && (
        // Orbital ellipses + harmonic rings (Science)
        <g stroke="currentColor" strokeWidth="1.5">
          <ellipse cx="258" cy="58" rx="68" ry="26" transform="rotate(-18 258 58)" strokeOpacity="0.28" />
          <ellipse cx="258" cy="58" rx="68" ry="26" transform="rotate(24 258 58)" strokeOpacity="0.2" />
          <circle cx="258" cy="58" r="14" strokeOpacity="0.32" />
          <circle cx="258" cy="58" r="5" fill="currentColor" fillOpacity="0.32" stroke="none" />
          <circle cx="204" cy="76" r="3.5" fill="currentColor" fillOpacity="0.3" stroke="none" />
          <circle cx="308" cy="36" r="3" fill="currentColor" fillOpacity="0.26" stroke="none" />
        </g>
      )}
      {colour === 'rose' && (
        // Editorial margin rules + balanced folio arcs (English)
        <g stroke="currentColor" strokeWidth="1.4">
          <path d="M196 14V106" strokeOpacity="0.24" />
          <path d="M214 34H306M214 54H294M214 74H302M214 94H272" strokeOpacity="0.22" strokeLinecap="round" />
          <path d="M174 28C188 22 196 28 196 42" strokeOpacity="0.28" />
          <circle cx="298" cy="34" r="3.5" fill="currentColor" fillOpacity="0.26" stroke="none" />
        </g>
      )}
      {colour === 'emerald' && (
        // Orthogonal circuit traces + logic nodes (Computing)
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M178 36H226L244 54H310" strokeOpacity="0.28" />
          <path d="M194 84H236L254 66H294" strokeOpacity="0.22" />
          <path d="M262 18V42L276 54" strokeOpacity="0.2" />
          <circle cx="226" cy="36" r="4" fill="currentColor" fillOpacity="0.3" stroke="none" />
          <circle cx="244" cy="54" r="4.5" fill="currentColor" fillOpacity="0.36" stroke="none" />
          <circle cx="294" cy="66" r="4" fill="currentColor" fillOpacity="0.26" stroke="none" />
        </g>
      )}
      {colour !== 'blue' && colour !== 'orange' && colour !== 'rose' && colour !== 'emerald' && (
        // Layered geometric prisms
        <g stroke="currentColor" strokeWidth="1.5">
          <polygon points="246,16 304,50 246,104 188,50" strokeOpacity="0.24" />
          <polygon points="246,34 284,56 246,88 208,56" strokeOpacity="0.18" />
          <circle cx="246" cy="56" r="4.5" fill="currentColor" fillOpacity="0.32" stroke="none" />
        </g>
      )}
    </svg>
  )
}
