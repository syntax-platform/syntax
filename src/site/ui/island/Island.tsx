import type { HTMLAttributes, ReactNode } from 'react'
import './island.css'

export type IslandElement = 'section' | 'div' | 'header' | 'article'

export interface IslandProps extends HTMLAttributes<HTMLElement> {
  as?: IslandElement
  /** Applies the hover border rule (only where the whole tab is a link/action). */
  interactive?: boolean
  children: ReactNode
}

export function Island({
  as = 'section',
  interactive = false,
  className,
  children,
  ...rest
}: IslandProps) {
  const Tag = as
  const classes = [
    'sx-island',
    interactive ? 'is-interactive' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  )
}

export interface IslandHeaderProps {
  title: ReactNode
  titleId?: string
  subtitle?: ReactNode
  count?: ReactNode
  action?: ReactNode
}

export function IslandHeader({
  title,
  titleId,
  subtitle,
  count,
  action,
}: IslandHeaderProps) {
  return (
    <div className="sx-island-header">
      <div className="sx-island-header-titles">
        <div className="sx-island-heading-row">
          <h2 id={titleId} className="sx-island-heading">
            {title}
          </h2>
          {count}
        </div>
        {subtitle && (
          <p className="sx-island-sub">{subtitle}</p>
        )}
      </div>
      {action && <div className="sx-island-header-action">{action}</div>}
    </div>
  )
}
