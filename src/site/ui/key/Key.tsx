import type { AnchorHTMLAttributes, ButtonHTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react'
import './key.css'

export type KeyTone = 'ink' | 'quiet' | 'danger' | 'right' | 'course' | 'white'

interface KeyLook {
  tone?: KeyTone
  /** Nothing to check yet. It can still be pressed, and the page says what to do first. */
  waiting?: boolean
  /** "set" is 340 wide, and the full width on a phone. "full" is as wide as what holds it. "words" fits its label. */
  width?: 'set' | 'full' | 'words'
  /** "small" is 44 tall, for a row of actions. */
  size?: 'big' | 'small'
  children: ReactNode
}

export type KeyProps =
  | (KeyLook & { href?: undefined; ref?: Ref<HTMLButtonElement> } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>)
  | (KeyLook & { href: string; ref?: Ref<HTMLAnchorElement> } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'href'>)

/**
 * The main button: a face standing on a darker side. The same box in every tone and state.
 * The course tone needs only `--course`, the course's line colour for this theme, on something around it.
 */
export function Key({ tone = 'ink', waiting = false, width = 'set', size = 'big', className, children, ...rest }: KeyProps) {
  const look = {
    className: `sx-key${className ? ` ${className}` : ''}`,
    'data-tone': waiting ? 'waiting' : tone,
    'data-width': width,
    'data-size': size === 'small' ? 'small' : undefined,
    'aria-disabled': waiting || undefined,
  }
  const face = <span className="sx-key-face">{children}</span>
  // The browser draws no press for Enter, so the key shows one itself.
  const showEnter = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' && !event.repeat) dipKey(event.currentTarget)
  }
  if (rest.href !== undefined) {
    const { onKeyDown, ...link } = rest
    return <a {...link} {...look} onKeyDown={event => { showEnter(event); onKeyDown?.(event) }}>{face}</a>
  }
  const { onKeyDown, ...button } = rest
  return <button type="button" {...button} {...look} onKeyDown={event => { showEnter(event); onKeyDown?.(event) }}>{face}</button>
}

/** Shows a press made with a key on the keyboard, which the browser does not draw for Enter. */
export function dipKey(element: HTMLElement | null): void {
  if (!element) return
  element.dataset.down = ''
  window.setTimeout(() => delete element.dataset.down, 100)
}
