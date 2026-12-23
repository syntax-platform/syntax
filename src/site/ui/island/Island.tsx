import type { HTMLAttributes, ReactNode } from 'react'
import { Part } from '../../slots/Part'
import './island.css'

export type IslandElement = 'section' | 'div' | 'header' | 'article'

export interface IslandProps extends HTMLAttributes<HTMLElement> {
  as?: IslandElement
  /** Applies the hover border rule (only where the whole tab is a link/action). */
  interactive?: boolean
  /** Removes internal padding when a full-bleed link owns the inner padding. */
  flush?: boolean
  children: ReactNode
}

export function Island({
  as = 'section',
  interactive = false,
  flush = false,
  className,
  children,
  ...rest
}: IslandProps) {
  const Tag = as
  const classes = [
    'sx-island',
    interactive ? 'is-interactive' : '',
    flush ? 'is-flush' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Part id="ui.island@1" model={{ variant: 'plain', interactive }}>
      <Tag className={classes} {...rest}>
        {children}
      </Tag>
    </Part>
  )
}

export interface IslandHeaderProps {
  title: ReactNode
  titleId?: string
  as?: 'h1' | 'h2' | 'h3'
  subtitle?: ReactNode
  subtitleTestId?: string
  count?: ReactNode
  action?: ReactNode
  className?: string
}

export function IslandHeader({
  title,
  titleId,
  as = 'h2',
  subtitle,
  subtitleTestId,
  count,
  action,
  className,
}: IslandHeaderProps) {
  const Heading = as
  return (
    <div className={className ? `sx-island-header ${className}` : 'sx-island-header'}>
      <div className="sx-island-header-titles">
        <div className="sx-island-heading-row">
          <Heading id={titleId} className="sx-island-heading">
            {title}
          </Heading>
          {count}
        </div>
        {subtitle && (
          <p className="sx-island-sub" data-testid={subtitleTestId}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="sx-island-header-action">{action}</div>}
    </div>
  )
}
