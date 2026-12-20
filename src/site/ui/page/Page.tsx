import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode, type CSSProperties } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { PixelStage } from '../../pixelCards/stage'
import { headColours, headPx, ICON_SIZE, renderHeadIcon, renderHeadScene, type HeadScene, type HeadVersion } from './headScenes'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { CourseCoverHue } from '../../library/libraryModel'
import './page.css'
import './headLooks.css'

/*
 * The one shape every screen of the website has (plan/blueprints/page-layout.md): a title, a wide main
 * column, and beside it one quiet side column that helps you find things. Each screen fills the shape in;
 * none of them sets its own widths.
 */

export interface PageProps {
  /** The page's name, its one h1. */
  title: ReactNode
  /** One short line under the title. */
  lead?: ReactNode
  /** The page's one or two actions, at the right end of the title's row. */
  actions?: ReactNode
  /** The page's own icon, on a raised tile at the start of its title. */
  icon?: LucideIcon
  scene?: HeadScene
  /** The title plate's colour, one of the course covers' (Profile's banner is one too). */
  hue?: CourseCoverHue
  /** The side column. It stays in view while the main column scrolls. */
  side?: ReactNode
  /** What the side column is, for a screen reader: "Filters", "Your Classes". */
  sideLabel?: string
  sideAt?: 'left' | 'right'
  /** Where the side column goes when there is no room beside the main one. */
  sideWhenNarrow?: 'above' | 'below' | 'hidden'
  /** 'read' is one calm column for text and forms. */
  width?: 'full' | 'read'
  className?: string
  testId?: string
  children: ReactNode
}

export function Page({
  title,
  lead,
  actions,
  icon,
  hue,
  scene,
  side,
  sideLabel,
  sideAt = 'left',
  sideWhenNarrow = 'below',
  width = 'full',
  className,
  testId,
  children,
}: PageProps) {
  return (
    <div
      className={className ? `sx-page ${className}` : 'sx-page'}
      data-width={width}
      data-side={side ? sideAt : undefined}
      data-side-narrow={side ? sideWhenNarrow : undefined}
      data-testid={testId}
    >
      <PageTitle title={title} lead={lead} actions={actions} icon={icon} hue={hue} scene={scene} />
      {side && (
        <aside className="sx-page-side" aria-label={sideLabel}>
          {side}
        </aside>
      )}
      <div className="sx-page-main">{children}</div>
    </div>
  )
}

export interface PageTitleProps {
  title: ReactNode
  lead?: ReactNode
  actions?: ReactNode
  icon?: LucideIcon
  hue?: CourseCoverHue
  className?: string
  /** TRIAL: the pixel world behind the name. */
  scene?: HeadScene
}

/** TRIAL: the page's pixel world, at one art pixel to every HEAD_PX CSS pixels, redrawn when its box changes size. */
/** TRIAL: which drawing and which icon to show, read from html[data-headv] and html[data-headicon], for comparing. */
function useTrialChoice(): { version: HeadVersion; icon: 'line' | HeadVersion; look: string } {
  const read = () => {
    const d = document.documentElement.dataset
    return { version: (d.headv as HeadVersion) ?? 'a', icon: (d.headicon as 'line' | HeadVersion) ?? 'line', look: d.look ?? '' }
  }
  const [choice, setChoice] = useState(read)
  useEffect(() => {
    const watch = new MutationObserver(() => setChoice(old => {
      const next = read()
      return old.version === next.version && old.icon === next.icon && old.look === next.look ? old : next
    }))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-headv', 'data-headicon', 'data-look'] })
    return () => watch.disconnect()
  }, [])
  return choice
}

function HeadArt({ scene }: { scene: HeadScene }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useShownTheme() === 'dark'
  const { version, look } = useTrialChoice()
  const [size, setSize] = useState<{ w: number; h: number; px: number } | null>(null)
  useEffect(() => {
    const node = box.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const r = node.getBoundingClientRect()
      const px = headPx(r.height)
      const w = Math.ceil(r.width / px)
      const h = Math.ceil(r.height / px)
      setSize(old => (old && old.w === w && old.h === h && old.px === px ? old : { w, h, px }))
    }
    // Measured now as well: the box was hidden until a look was chosen, and a hidden box is not always reported.
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    // A page kept in the background is measured as nothing wide; it is measured again when it comes into view.
    const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(measure)
    seen?.observe(node)
    return () => {
      watch.disconnect()
      seen?.disconnect()
    }
  }, [look])
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !size || size.w < 8 || size.h < 8) return
    const stage = new PixelStage(size.w, size.h)
    const phone = size.w * size.px < 600
    // The words sit on the lower left of the osu! card, so the picture stands to the right there.
    // The tile stands over the foot of the picture at its left (except on Settings, where it sits below), so the
    // picture is composed in the room to the right of it.
    const tileAbove = look === 'banner' && !box.current?.closest('.sx-set-bar')
    const clear = tileAbove ? Math.ceil((phone ? 16 + 84 + 8 : 24 + 112 + 8) / size.px) : 0
    const frame = look === 'osu'
      ? { focus: phone ? 0.68 : 0.66, quietLeft: true, clear: 0 }
      : { focus: (clear + (size.w - clear) / 2) / size.w, quietLeft: tileAbove, clear }
    renderHeadScene(stage, scene, dark, version, frame)
    stage.blit(ctx, ctx.createImageData(size.w, size.h))
  }, [scene, dark, size, version, look])
  return (
    <div ref={box} className="sx-ph-art" aria-hidden="true">
      {size && <canvas ref={canvas} width={size.w} height={size.h} className="sx-pixels" style={{ width: size.w * size.px, height: size.h * size.px }} />}
    </div>
  )
}

function HeadIcon({ scene, version }: { scene: HeadScene; version: HeadVersion }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useShownTheme() === 'dark'
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const stage = new PixelStage(ICON_SIZE, ICON_SIZE)
    renderHeadIcon(stage, scene, dark, version, true)
    stage.blit(ctx, ctx.createImageData(ICON_SIZE, ICON_SIZE))
  }, [scene, dark, version])
  return <canvas ref={canvas} width={ICON_SIZE} height={ICON_SIZE} className="sx-pixels sx-ph-icon-art" />
}

/**
 * A page's name on its plate: a soft ground in one of the covers' colours, the page's icon on a raised tile, the name,
 * one line under it, and the actions at the end. Every screen's title is this one, so they are one family with Profile.
 */
export function PageTitle({ title, lead, actions, icon: Icon, hue = 'blue', className, scene }: PageTitleProps) {
  const dark = useShownTheme() === 'dark'
  const trial = useTrialChoice()
  const pixelIcon = scene && trial.look && trial.icon !== 'line' ? trial.icon : null
  const colours = headColours(hue, dark)
  return (
    <header
      className={`sx-page-head sx-lib-hue-${hue}${className ? ` ${className}` : ''}`}
      data-scene={scene}
      style={{ '--ph-deep': colours.deep, '--ph-mid': colours.mid, '--ph-lit': colours.lit } as CSSProperties}
    >
      {scene && <HeadArt scene={scene} />}
      <div className="sx-page-head-words">
        {Icon && (
          <span className="sx-page-icon" aria-hidden="true" data-pixel={pixelIcon ? '' : undefined}>
            {pixelIcon && scene ? <HeadIcon scene={scene} version={pixelIcon} /> : <Icon size={24} strokeWidth={2} />}
          </span>
        )}
        <div className="sx-page-head-text">
          <h1 className="sx-page-name">{title}</h1>
          {lead && <p className="sx-page-lead">{lead}</p>}
        </div>
      </div>
      {actions && <div className="sx-page-actions">{actions}</div>}
    </header>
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
  testId?: string
  children: ReactNode
}

/** A heading and what belongs under it. */
export function Section({ title, hideTitle = false, href, onOpen, control, size = 'normal', className, testId, children }: SectionProps) {
  const id = useId()
  return (
    <section
      className={className ? `sx-section ${className}` : 'sx-section'}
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

/** Covers in even columns: as many as fit, never fewer than two. Its children are `CourseCard`s. */
export function CoverGrid({ className, ...rest }: ComponentPropsWithoutRef<'div'>) {
  return <div className={className ? `sx-cover-grid ${className}` : 'sx-cover-grid'} {...rest} />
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

export interface SideItem {
  key: string
  label: string
  icon?: ReactNode
  /** A small number at the right end. */
  count?: number
  /** With an address the item is a link to a page; without one it is a choice on this page. */
  href?: string
}

export interface SideNavProps {
  label: string
  /** Shown above the items when the side column holds more than one group. */
  heading?: string
  items: readonly SideItem[]
  active: string | null
  onPick: (key: string) => void
  testId?: string
}

/** Places or choices down the side column. With no room for a column they become one row you can swipe. */
export function SideNav({ label, heading, items, active, onPick, testId }: SideNavProps) {
  return (
    <nav className="sx-side-nav" aria-label={label} data-testid={testId}>
      {heading && <p className="sx-side-heading">{heading}</p>}
      <ul className="sx-side-items">
        {items.map(item => {
          const on = item.key === active
          const inside = (
            <>
              {item.icon && <span className="sx-side-icon" aria-hidden="true">{item.icon}</span>}
              <span className="sx-side-label">{item.label}</span>
              {item.count !== undefined && <span className="sx-side-count">{item.count}</span>}
            </>
          )
          return (
            <li key={item.key}>
              {item.href ? (
                <a className="sx-side-item" href={item.href} aria-current={on ? 'page' : undefined} onClick={event => pressLink(event, () => onPick(item.key))}>
                  {inside}
                </a>
              ) : (
                <button type="button" className="sx-side-item" aria-pressed={on} onClick={() => onPick(item.key)}>
                  {inside}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
