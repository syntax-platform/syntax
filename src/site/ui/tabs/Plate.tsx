import type { ComponentProps } from 'react'

/**
 * A rounded shape that can change width without being stretched: a middle and two round ends. It fills its parent,
 * so at rest the browser's own layout keeps it in place and nothing measures it. `glide` moves the three parts.
 */
export function Plate({ className, ...rest }: ComponentProps<'span'>) {
  return (
    <span className={`sx-plate${className ? ` ${className}` : ''}`} aria-hidden="true" {...rest}>
      <span />
      <span />
      <span />
    </span>
  )
}
