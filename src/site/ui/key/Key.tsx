import { useLayoutEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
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

/** There is something to do at last: up out of the page, a little past its place, and down on it. */
const RISE = [
  { transform: 'translateY(4px)', easing: 'cubic-bezier(.2, .8, .3, 1)' },
  { transform: 'translateY(-6px)', offset: 0.36, easing: 'cubic-bezier(.5, 0, .7, .6)' },
  { transform: 'translateY(1.5px)', offset: 0.68 },
  { transform: 'translateY(-1px)', offset: 0.86 },
  { transform: 'none' },
]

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
  const top = useRef<HTMLSpanElement>(null)
  const waited = useRef(waiting)
  useLayoutEffect(() => {
    if (waited.current && !waiting && !prefersReducedMotion()) top.current?.animate?.(RISE, { duration: 420, easing: 'ease-out' })
    waited.current = waiting
  }, [waiting])
  const face = <span ref={top} className="sx-key-face">{children}</span>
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
