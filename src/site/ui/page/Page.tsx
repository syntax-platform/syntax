import { useId, type ComponentPropsWithoutRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { CourseCoverHue } from '../../library/libraryModel'
import './page.css'

export interface PageProps {
  /** The page's name, its one h1, on a plate in one of the course covers' colours. */
  title: ReactNode
  hue?: CourseCoverHue
  className?: string
  testId?: string
  children: ReactNode
}

/** A page of text: its name on its plate, and one calm column under it. */
export function Page({ title, hue = 'blue', className, testId, children }: PageProps) {
  return (
    <div className={className ? `sx-page ${className}` : 'sx-page'} data-testid={testId}>
      <header className={`sx-page-head sx-lib-hue-${hue}`}>
        <h1 className="sx-page-name">{title}</h1>
      </header>
      <div className="sx-page-main">{children}</div>
    </div>
  )
}

/** A plain press is ours; one with a modifier key is the browser's, such as open in a new tab. */
export function pressLink(event: MouseEvent, onPress: (() => void) | undefined) {
  if (!onPress || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  onPress()
}

export interface SectionProps {
  title: string
  /** Kept for screen readers only, where the page's own title already says it. */
  hideTitle?: boolean
  /** Makes the heading a link to the full list, with a chevron after it. */
  href?: string
  onOpen?: () => void
  /** One small control at the right end of the heading's row, such as a sort menu. */
  control?: ReactNode
  /** 'small' is for the side column. */
  size?: 'normal' | 'small'
  className?: string
  style?: CSSProperties
  testId?: string
  children: ReactNode
}

/** A heading and what belongs under it. */
export function Section({ title, hideTitle = false, href, onOpen, control, size = 'normal', className, style, testId, children }: SectionProps) {
  const id = useId()
  return (
    <section
      className={className ? `sx-section ${className}` : 'sx-section'}
      style={style}
      data-size={size}
      aria-labelledby={id}
      data-testid={testId}
    >
      <div className={hideTitle ? 'sx-sr-only' : 'sx-section-head'}>
        <h2 className="sx-section-title" id={id}>
          {href ? (
            <a href={href} className="sx-section-link" onClick={event => pressLink(event, onOpen)}>
              {title}
              <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            title
          )}
        </h2>
        {control}
      </div>
      {children}
    </section>
  )
}

/** Flat rows with a hairline between them. Its children are `Row`s. */
export function RowList({ className, ...rest }: ComponentPropsWithoutRef<'ul'>) {
  return <ul className={className ? `sx-rows ${className}` : 'sx-rows'} {...rest} />
}

export interface RowProps {
  /** A picture, crest or icon, at most 48 pixels. */
  icon?: ReactNode
  title: ReactNode
  /** One quiet line under the title. */
  meta?: ReactNode
  /** What sits at the right end: a date, a count, a switch or a small button. */
  end?: ReactNode
  /** With an address or an action, the title's whole row is pressable. */
  href?: string
  onPress?: () => void
  current?: boolean
  testId?: string
}

export function Row({ icon, title, meta, end, href, onPress, current, testId }: RowProps) {
  const words = (
    <>
      <span className="sx-row-title">{title}</span>
      {meta && <span className="sx-row-meta">{meta}</span>}
    </>
  )
  return (
    <li className="sx-row" data-pressable={href || onPress ? 'true' : undefined} data-current={current || undefined} data-testid={testId}>
      {icon && <span className="sx-row-icon">{icon}</span>}
      {href ? (
        <a className="sx-row-words" href={href} aria-current={current ? 'page' : undefined} onClick={event => pressLink(event, onPress)}>
          {words}
        </a>
      ) : onPress ? (
        <button type="button" className="sx-row-words" aria-current={current ? 'true' : undefined} onClick={onPress}>
          {words}
        </button>
      ) : (
        <span className="sx-row-words">{words}</span>
      )}
      {end && <span className="sx-row-end">{end}</span>}
    </li>
  )
}
