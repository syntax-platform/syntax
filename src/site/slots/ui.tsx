import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { CourseCoverHue } from '../library/libraryModel'
import { Island } from '../ui/island'
import { useCurrentMod } from './Part'
import '../components/courseCover.css'
import './ui.css'

export interface CoverFrameProps {
  hue?: CourseCoverHue
  className?: string
  style?: CSSProperties
  children: ReactNode
  'data-testid'?: string
}

export function CoverFrame({
  hue = 'neutral',
  className,
  style,
  children,
  'data-testid': testId,
}: CoverFrameProps) {
  return (
    <div
      className={`sx-lib-cover sx-lib-hue-${hue} sx-mod-cover-frame${className ? ` ${className}` : ''}`}
      style={style}
      data-testid={testId}
    >
      {children}
    </div>
  )
}

export interface BadgeProps {
  tone?: 'neutral' | 'accent' | 'subtle'
  className?: string
  children: ReactNode
  'data-testid'?: string
}

export function Badge({
  tone = 'neutral',
  className,
  children,
  'data-testid': testId,
}: BadgeProps) {
  return (
    <span
      className={`sx-mod-badge is-${tone}${className ? ` ${className}` : ''}`}
      data-testid={testId}
    >
      {children}
    </span>
  )
}

export interface IslandCardProps {
  title: string
  subtitle?: string
  badge?: ReactNode
  action?: ReactNode
  children?: ReactNode
  className?: string
  'data-testid'?: string
}

export function IslandCard({
  title,
  subtitle,
  badge,
  action,
  children,
  className,
  'data-testid': testId,
}: IslandCardProps) {
  return (
    <Island
      className={`sx-mod-island-card${className ? ` ${className}` : ''}`}
      aria-label={title}
      data-testid={testId}
    >
      <div className="sx-mod-island-head">
        <div className="sx-mod-island-titles">
          <div className="sx-mod-island-title-row">
            <h2 className="sx-mod-island-title">{title}</h2>
            {badge}
          </div>
          {subtitle && <p className="sx-mod-island-sub">{subtitle}</p>}
        </div>
        {action && <div className="sx-mod-island-action">{action}</div>}
      </div>
      {children && <div className="sx-mod-island-body">{children}</div>}
    </Island>
  )
}

export interface PortalProps {
  children: ReactNode
  /** Optional explicit mod ID; defaults to the active mod from ModContext. */
  modId?: string
  /** Optional mount container; defaults to document.body. */
  container?: Element | null
  className?: string
  'data-testid'?: string
}

/** Host portal for mod dialogs and popovers that preserves data-extension for scoped styles. */
export function Portal({
  children,
  modId,
  container,
  className,
  'data-testid': testId,
}: PortalProps) {
  const activeMod = useCurrentMod()
  const resolvedModId = modId ?? activeMod?.modId ?? 'unknown'
  const targetContainer =
    container ?? (typeof document !== 'undefined' ? document.body : null)

  if (!targetContainer) return null

  return createPortal(
    <div
      className={`sx-mod-portal${className ? ` ${className}` : ''}`}
      data-extension={resolvedModId}
      data-extension-portal="true"
      data-testid={testId}
    >
      {children}
    </div>,
    targetContainer,
  )
}
