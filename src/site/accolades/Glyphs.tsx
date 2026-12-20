import type { SVGProps } from 'react'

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

/** The Accolades card. */
export function AccoladeGlyph({ size = 18, ...rest }: GlyphProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <rect x="4" y="2.75" width="12" height="14.5" rx="2.5" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.12" />
      <circle cx="10" cy="8.5" r="2.6" stroke="currentColor" strokeWidth="1.7" />
      <path d="M7.2 13.75H12.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}
