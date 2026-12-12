import type { HTMLAttributes, ReactNode } from 'react'
import { Part } from '../../slots/Part'
import './lane.css'

export type LaneSize = 'default' | 'compact'

export interface LaneProps extends HTMLAttributes<HTMLDivElement> {
  ariaLabel: string
  size?: LaneSize
  testId?: string
  children: ReactNode
}

export function Lane({
  ariaLabel,
  size = 'default',
  testId,
  className,
  children,
  ...rest
}: LaneProps) {
  const classes = ['sx-lane', size === 'compact' ? 'is-compact' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <Part id="ui.lane@1" model={{ size }}>
      <div
        role="region"
        aria-label={ariaLabel}
        className={classes}
        data-lane-size={size}
        data-testid={testId}
        {...rest}
      >
        {children}
      </div>
    </Part>
  )
}
