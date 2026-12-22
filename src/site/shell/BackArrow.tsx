import './backArrow.css'

/**
 * The way back, drawn with the S's own stroke: its weight, its bend at the point, and its straight cut at the ends. It is
 * two pieces, as the S is: the point goes ahead towards where it leads and the line behind it stretches. Inside whatever
 * is pressed (`sx-back`), such as the lesson's own key.
 */
export function BackDrawing() {
  return (
    <span className="sx-back-drawing" aria-hidden="true">
      <svg className="sx-back-line" viewBox="0 0 40 40" focusable="false">
        <path d="M7 15.75H39V24.25H7z" fill="currentColor" />
      </svg>
      <svg className="sx-back-point" viewBox="0 0 40 40" focusable="false">
        <path d="M18.5 4L7.62 14.87a7.25 7.25 0 0 0 0 10.26L18.5 36" fill="none" stroke="currentColor" strokeWidth="8.5" />
      </svg>
    </span>
  )
}

export function BackArrow({ onBack, away = false }: { onBack: () => void; /** It has nowhere to lead just now, and is out of sight. */ away?: boolean }) {
  return (
    <button type="button" className="sx-back sx-back-button" aria-label="Back" data-testid="shell-back" inert={away || undefined} onClick={onBack}>
      <BackDrawing />
    </button>
  )
}
