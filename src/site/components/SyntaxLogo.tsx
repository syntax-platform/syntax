import './syntaxLogo.css'

/**
 * The Syntax S, drawn as one stroke in a 64 by 64 box. It is centred and reads the same upside down, so it can be
 * turned, moved and scaled about its middle without looking off.
 */
export const SYNTAX_S = {
  path: 'M46 17.5H25.25a7.25 7.25 0 0 0 0 14.5H38.75a7.25 7.25 0 0 1 0 14.5H18',
  stroke: 8.5,
} as const

/** The S alone, in the colour of the words around it. */
export function SyntaxS({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d={SYNTAX_S.path} stroke="currentColor" strokeWidth={SYNTAX_S.stroke} />
    </svg>
  )
}

/**
 * The S on its key: black with a white S on a light page, white with a black S on a dark one. `--logo-size` is its width.
 * It is drawn only; put it inside the button or link that is pressed, and the face goes down with it.
 */
export function SyntaxLogo({ className }: { className?: string }) {
  return (
    <span className={className ? `sx-logo ${className}` : 'sx-logo'} aria-hidden="true">
      <span className="sx-logo-side" />
      <span className="sx-logo-face">
        <SyntaxS className="sx-logo-s" />
      </span>
    </span>
  )
}
