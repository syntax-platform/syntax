import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { Part } from '../../slots/Part'
import { buildNotchedIslandPath, type NotchAlign } from './notchPath'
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

export interface NotchedIslandProps extends HTMLAttributes<HTMLElement> {
  as?: IslandElement
  /** Diameter in pixels of the round item sitting in the notch. */
  notchSize: number
  /** Clear gap in pixels between the round item and the outline (default 10). */
  notchGap?: number
  /** Horizontal alignment of the notch on the top edge (or corner for split tabs). */
  notchAlign?: NotchAlign
  /** Optional explicit x-coordinate (px from left edge) for the notch center when notchAlign="start". */
  notchCenter?: number
  /** Optional horizontal offset (px outside the inner vertical edge) for "top-right" / "top-left" split notches. */
  notchOffset?: number
  /** Vertical over horizontal notch radius (default 1). Below 1 the notch is an ellipse that hugs a tilted orbit. */
  notchSquash?: number
  /** Optional vertical offset (px past the edge) for the notch centre, e.g. half the gap to the tabs that share one hole. */
  notchOffsetY?: number
  /** Which edge carries the notch (default "top"). "bottom" flips the outline so the cutout opens downward. */
  notchEdge?: 'top' | 'bottom'
  /** Content rendered inside the circular notch, centred on the top edge. */
  notch?: ReactNode
  /** Applies hover stroke colour change when the whole tab is interactive. */
  interactive?: boolean
  children: ReactNode
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export function NotchedIsland({
  as = 'section',
  notchSize,
  notchGap = 10,
  notchAlign = 'center',
  notchCenter,
  notchOffset = 0,
  notchSquash = 1,
  notchOffsetY = 0,
  notchEdge = 'top',
  notch,
  interactive = false,
  className,
  style,
  children,
  ...rest
}: NotchedIslandProps) {
  const hostRef = useRef<HTMLElement | null>(null)
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 })

  useIsomorphicLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return

    const measure = () => {
      const rect = el.getBoundingClientRect()
      const nextW = Math.round(rect.width * 100) / 100
      const nextH = Math.round(rect.height * 100) / 100
      setSize(prev => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }))
    }

    measure()

    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measure())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const geometry = useMemo(
    () =>
      buildNotchedIslandPath({
        width: size.width,
        height: size.height,
        notchSize,
        notchGap,
        notchAlign,
        notchCenter,
        notchOffset,
        notchSquash,
        notchOffsetY,
      }),
    [size.width, size.height, notchSize, notchGap, notchAlign, notchCenter, notchOffset, notchSquash, notchOffsetY],
  )

  const Tag = as
  const squash = Number.isFinite(notchSquash) && notchSquash > 0 ? notchSquash : 1
  const offsetY = Number.isFinite(notchOffsetY) && notchOffsetY > 0 ? notchOffsetY : 0
  const notchDepth = Math.max(0, (notchSize / 2 + notchGap - offsetY) * squash)
  const cxCss =
    geometry.cx > 0
      ? `${geometry.cx}px`
      : notchAlign === 'center'
        ? '50%'
        : `${typeof notchCenter === 'number' && Number.isFinite(notchCenter) ? notchCenter : 24 + notchDepth}px`

  const mergedStyle: CSSProperties = {
    '--sx-notch-size': `${notchSize}px`,
    '--sx-notch-gap': `${notchGap}px`,
    '--sx-notch-depth': `${notchDepth}px`,
    '--sx-notch-cx': cxCss,
    ...style,
  } as CSSProperties

  const classes = [
    'sx-notched-island',
    interactive ? 'is-interactive' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Part id="ui.island@1" model={{ variant: 'notched', interactive }}>
      <Tag
        ref={hostRef as never}
        className={classes}
        style={mergedStyle}
        data-notch-align={notchAlign}
        data-notch-size={notchSize}
        data-notch-gap={notchGap}
        data-notch-edge={notchEdge}
        {...rest}
      >
        {geometry.path && (
          <svg
            className="sx-notched-island-svg"
            viewBox={`0 0 ${size.width} ${size.height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            data-testid="notched-island-svg"
          >
            <path
              className="sx-notched-island-path"
              d={geometry.path}
              transform={notchEdge === 'bottom' ? `matrix(1 0 0 -1 0 ${size.height})` : undefined}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}

        {notch && (
          <div className="sx-notched-island-notch" data-testid="notched-island-notch">
            {notch}
          </div>
        )}

        <div className="sx-notched-island-body">{children}</div>
      </Tag>
    </Part>
  )
}
