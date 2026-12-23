import './backArrow.css'

/**
 * The way back, drawn to go with the letters of the name: as heavy as they are, its point two strokes with level cuts like
 * the feet of the x. It is two pieces: the point goes ahead towards where it leads and the line behind it stretches. Inside
 * whatever is pressed (`sx-back`), such as the lesson's own key.
 */
export function BackDrawing() {
  return (
    <span className="sx-back-drawing" aria-hidden="true">
      <svg className="sx-back-line" viewBox="0 0 24 24" focusable="false">
        <path d="M5 10.2H22.5V13.8H5z" fill="currentColor" />
      </svg>
      <svg className="sx-back-point" viewBox="0 0 24 24" focusable="false">
        <path d="M9.6 3.6H14.6L6.6 12L14.6 20.4H9.6L1.6 12z" fill="currentColor" />
      </svg>
    </span>
  )
}

interface BackArrowProps {
  onBack: () => void
  /** The page it leads away from, which says where you are and never where the arrow goes. */
  name?: string
  testId?: string
}

export function BackArrow({ onBack, name, testId = 'shell-back' }: BackArrowProps) {
  return (
    <button type="button" className="sx-back sx-back-button" data-line="" aria-label={name ? `Back from ${name}` : 'Back'} title="Back" data-testid={testId} onClick={onBack}>
      <BackDrawing />
      {name && <span className="sx-back-name">{name}</span>}
    </button>
  )
}
