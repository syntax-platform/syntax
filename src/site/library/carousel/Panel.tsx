// Converted from vendor/osu/osu/osu.Game/Screens/Select/Panel.cs (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE).
// Mirrored for Syntax, whose list sits on the left: TopLevelContent moves left by its X offset instead of right, and
// the selection and keyboard layers face the other way. Everything inside it is moved back by the same offset, so
// the words stay one straight column while the panel's right edge makes osu!'s curve and steps.

import { memo, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { DEPTH_LAYER, PANEL_X_OFFSET, type CarouselKind } from './BeatmapCarousel'
import { fadeTo } from './Easing'

export const CORNER_RADIUS = 10
const active_x_offset = 25
export const DURATION = 400

/** Panel.updateXOffset, in osu!'s units. */
export function panelXOffset(kind: CarouselKind, expanded: boolean, selected: boolean, keyboardSelected: boolean): number {
  let x = PANEL_X_OFFSET[kind] + CORNER_RADIUS
  if (!expanded && !selected) x += kind === 'lesson' ? active_x_offset * 2 : active_x_offset * 4
  if (!keyboardSelected) x += active_x_offset
  return x
}

/** Where the words of each kind of panel start, from the screen's left edge, in osu!'s units. */
const CONTENT_LEFT: Record<CarouselKind, number> = { group: 6, course: 12, lesson: 12 + PANEL_X_OFFSET.lesson - PANEL_X_OFFSET.course }

export interface PanelElements {
  /** Moved by the carousel every frame: its curve and the panel's Y. */
  root: HTMLDivElement
  /** Moved back by the curve, so the content stays put. */
  counter: HTMLDivElement
  /** Imperative activation flash (Panel.Activated), avoiding unnecessary React re-renders. */
  flash: (reduced: boolean) => void
  /** Last applied visibility and coordinates so the rAF loop skips no-op style writes. */
  visible: boolean | null
  lastX: number
  lastY: number
}

export interface PanelProps {
  kind: CarouselKind
  id: string
  testId: string
  height: number
  expanded: boolean
  selected: boolean
  keyboardSelected: boolean
  /** Panel.AccentColour */
  accentColour?: string
  /** Panel.Background: drawn behind the icon and the content. */
  background?: ReactNode
  /** Panel.Icon, and how wide it is now, in osu!'s units. */
  icon?: ReactNode
  iconWidth?: number
  /** Pinned inside the visible right edge of TopLevelContent (e.g. PanelGroup's count pill). */
  trailing?: ReactNode
  /** Grayed-out state for lessons not yet reached (still clickable to inspect). */
  muted?: boolean
  reduced?: boolean
  exiting?: boolean
  /** Carousel.cs:993 ChangeChildDepth: closer to selection sits in front within the same DepthLayer. */
  zIndex?: number
  register: (elements: PanelElements | null) => void
  onClick?: () => void
  label?: string
  children: ReactNode
}

export const Panel = memo(function Panel({
  kind,
  id,
  testId,
  height,
  expanded,
  selected,
  keyboardSelected,
  accentColour,
  background,
  icon,
  iconWidth = 0,
  trailing,
  muted = false,
  reduced = false,
  exiting = false,
  zIndex,
  register,
  onClick,
  label,
  children,
}: PanelProps) {
  const root = useRef<HTMLDivElement>(null)
  const counter = useRef<HTMLDivElement>(null)
  const keyboardSelectionLayer = useRef<HTMLDivElement>(null)
  const activationFlash = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!root.current || !counter.current) {
      register(null)
      return
    }
    register({
      root: root.current,
      counter: counter.current,
      flash: isReduced => fadeTo(activationFlash.current, [[0, 1000, 'OutQuint']], { reduced: isReduced, from: 1 }),
      visible: null,
      lastX: Number.NaN,
      lastY: Number.NaN,
    })
    return () => register(null)
  }, [register])

  // KeyboardSelected.BindValueChanged
  const firstKeyboard = useRef(true)
  useEffect(() => {
    const layer = keyboardSelectionLayer.current
    if (firstKeyboard.current) {
      firstKeyboard.current = false
      if (layer) layer.style.opacity = keyboardSelected ? '0.5' : '0'
      return
    }
    if (keyboardSelected)
      fadeTo(
        layer,
        [
          [1, 80, 'Out'],
          [0.5, 2000, 'OutQuint'],
        ],
        { reduced },
      )
    else fadeTo(layer, [[0, 1000, 'OutQuint']], { reduced })
  }, [keyboardSelected, reduced])

  const x = panelXOffset(kind, expanded, selected, keyboardSelected)
  const selectedOrExpanded = expanded || selected
  const isGroup = kind === 'group'
  return (
    <div
      ref={root}
      id={id}
      className="osu-panel"
      data-kind={kind}
      data-selected={selectedOrExpanded || undefined}
      data-expanded={expanded || undefined}
      data-muted={muted || undefined}
      data-exiting={exiting || undefined}
      role={isGroup ? 'button' : 'option'}
      tabIndex={isGroup && !exiting ? 0 : undefined}
      aria-expanded={isGroup ? expanded : undefined}
      aria-selected={isGroup ? undefined : keyboardSelected}
      aria-label={label}
      data-testid={exiting ? undefined : testId}
      style={
        {
          height: `calc(${height} * var(--u))`,
          zIndex: exiting ? 1 : (zIndex ?? 10 - DEPTH_LAYER[kind]),
          '--x': x,
          '--content-left': CONTENT_LEFT[kind],
          '--icon-width': iconWidth,
          '--accent': accentColour ?? '#4ebfff',
        } as CSSProperties
      }
      onClick={exiting ? undefined : onClick}
      onKeyDown={
        isGroup && !exiting && onClick
          ? event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                event.stopPropagation()
                onClick()
              }
            }
          : undefined
      }
    >
      <div className="osu-panel-top">
        <div ref={counter} className="osu-panel-counter">
          <div className="osu-panel-unshift">
            <div className="osu-panel-frame">
              <div className="osu-panel-background">{background}</div>
              <div className="osu-panel-icon">{icon}</div>
              <div className="osu-panel-content-padding">
                <div className="osu-panel-content">{children}</div>
              </div>
              <div className="osu-panel-hover" aria-hidden="true" />
              <div className="osu-panel-selection" data-on={selectedOrExpanded || undefined} aria-hidden="true" />
              <div ref={keyboardSelectionLayer} className="osu-panel-keyboard" aria-hidden="true" />
              <div ref={activationFlash} className="osu-panel-flash" aria-hidden="true" />
              <div className="osu-panel-edge" data-on={selectedOrExpanded || undefined} aria-hidden="true" />
            </div>
          </div>
        </div>
        {/* The edge effect's right end, which moves with the panel's edge. */}
        <div className="osu-panel-edge osu-panel-edge-end" data-on={selectedOrExpanded || undefined} aria-hidden="true" />
        {trailing}
      </div>
    </div>
  )
})
