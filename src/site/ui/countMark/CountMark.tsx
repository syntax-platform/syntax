import type { HTMLAttributes, ReactNode } from 'react'
import { Part } from '../../slots/Part'
import './countMark.css'

export interface CountMarkProps extends HTMLAttributes<HTMLSpanElement> {
  /** Number or short count label shown inside the mark. */
  children: ReactNode
}

export function CountMark({ className, children, ...rest }: CountMarkProps) {
  const value =
    typeof children === 'string' || typeof children === 'number' ? children : ''

  return (
    <Part id="ui.count-mark@1" model={{ value }} asSpan={true}>
      <span
        className={className ? `sx-count-mark ${className}` : 'sx-count-mark'}
        {...rest}
      >
        {children}
      </span>
    </Part>
  )
}
