import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode, type CSSProperties } from 'react'
import { useLab } from '../../core/labs'
import { useShownTheme } from '../../core/theme/colorMode'
import { PixelStage } from '../../pixelCards/stage'
import { HEAD_VERSIONS, headColours, headPx, ICON_SIZE, renderHeadIcon, renderHeadScene, type HeadScene, type HeadVersion } from './headScenes'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { CourseCoverHue } from '../../library/libraryModel'
import './page.css'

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
  /** The pixel picture across the top of the page (PageTitle). */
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
  /** The pixel picture across the top. Without one the name stands on its plain plate. */
  scene?: HeadScene
  /** The tile and the name in the middle under the picture, instead of the tile standing over its left foot. */
  centred?: boolean
}

/** Each visit to a page shows the next of its pictures, starting from a random one. */
const nextVisit = new Map<HeadScene, number>()
function useVisitVersion(scene: HeadScene | undefined): HeadVersion {
  const [version] = useState<HeadVersion>(() => {
    if (!scene) return 'a'
    const all = HEAD_VERSIONS[scene]
    const n = nextVisit.get(scene) ?? Math.floor(Math.random() * all.length)
    nextVisit.set(scene, n + 1)
    return all[n % all.length]!
  })
  return version
}

/**
 * A page's pixel picture. Its height is set by the screen alone (page.css): the full picture on a big screen, the
 * compact one everywhere else, so it never changes while the page scrolls. It is drawn for the shape it is given, in
 * whole pixels, clear of the page's tile where the tile stands over it.
 */
export function PageArt({ scene, version = 'a', compact = false }: { scene: HeadScene; version?: HeadVersion; compact?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useShownTheme() === 'dark'
  const [size, setSize] = useState<{ w: number; h: number; px: number; clear: number } | null>(null)
  useEffect(() => {
    const node = box.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const r = node.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return
      const px = headPx(r.height)
      const w = Math.ceil(r.width / px)
      const h = Math.ceil(r.height / px)
      // The tile standing over the picture's foot: what is drawn keeps to the right of it.
      const tile = node.parentElement?.querySelector('.sx-page-icon')?.getBoundingClientRect()
      const over = tile && tile.top < r.bottom && tile.left < r.left + r.width / 3
      const clear = over ? Math.ceil((tile.right - r.left + 8) / px) : 0
      setSize(old => (old && old.w === w && old.h === h && old.px === px && old.clear === clear ? old : { w, h, px, clear }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    // A page kept in the background is measured as nothing; it is measured again when it comes into view.
    const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(measure)
    seen?.observe(node)
    return () => {
      watch.disconnect()
      seen?.disconnect()
    }
  }, [])
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !size || size.w < 8 || size.h < 8) return
    const stage = new PixelStage(size.w, size.h)
    const focus = (size.clear + (size.w - size.clear) / 2) / size.w
    renderHeadScene(stage, scene, dark, version, { focus, quietLeft: size.clear > 0, clear: size.clear, compact: size.px < 3 })
    stage.blit(ctx, ctx.createImageData(size.w, size.h))
  }, [scene, dark, size, version])
  return (
    <div ref={box} className="sx-ph-art" data-compact={compact || undefined} aria-hidden="true">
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
 * A page's name. With a scene and the `pixelBanners` Labs feature on: its pixel picture across the top, the page's
 * icon as a small picture on a raised tile standing over the picture's foot, the name beside it and the actions at the
 * end of that row. Otherwise a compact header with no icon: the pixel icons belong to the pictures, and a drawn icon
 * on a page with no picture looked generated (owner, 2026-12-21).
 */
export function PageTitle({ title, lead, actions, icon: Icon, hue = 'blue', className, scene, centred = false }: PageTitleProps) {
  const dark = useShownTheme() === 'dark'
  const showPixelBanners = useLab('pixelBanners')
  const activeScene = showPixelBanners ? scene : undefined
  const version = useVisitVersion(activeScene)
  const colours = headColours(hue, dark)
  return (
    <header
      className={`sx-page-head sx-lib-hue-${hue}${className ? ` ${className}` : ''}`}
      data-scene={activeScene}
      data-centred={centred || undefined}
      style={activeScene ? ({ '--ph-deep': colours.deep } as CSSProperties) : undefined}
    >
      {activeScene && <PageArt scene={activeScene} version={version} />}
      <div className="sx-page-head-words">
        {Icon && activeScene && (
          <span className="sx-page-icon" aria-hidden="true" data-pixel="">
            <HeadIcon scene={activeScene} version={version} />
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
