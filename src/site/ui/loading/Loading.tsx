import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import './loading.css'

/** Default anti-flash delay so fast responses resolve straight to real content. */
export const DEFAULT_SKELETON_DELAY_MS = 150

/** Every screen shape supported by PageSkeleton. */
export const PAGE_SHAPES = [
  'home',
  'library',
  'course',
  'lesson',
  'community',
  'create',
  'settings',
  'profile',
  'search',
  'whats-new',
  'page',
] as const

export type PageShape = (typeof PAGE_SHAPES)[number]

function useDelayedVisible(delayMs: number): boolean {
  const [visible, setVisible] = useState(() => delayMs <= 0)

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true)
      return
    }
    setVisible(false)
    const timer = window.setTimeout(() => setVisible(true), delayMs)
    return () => window.clearTimeout(timer)
  }, [delayMs])

  return visible
}

function useOffscreenPause(ref: RefObject<HTMLElement | null>): boolean {
  const [offscreen, setOffscreen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      const entry = entries[0]
      if (entry) setOffscreen(!entry.isIntersecting)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])

  return offscreen
}

export interface LoadingBlockProps {
  height?: number | string
  width?: number | string
  label?: string
  /** Anti-flash delay in milliseconds before the block fades in (default 150ms). */
  delayMs?: number
  /** Smoothly fades the block out before removal. */
  exiting?: boolean
  className?: string
  style?: CSSProperties
  testId?: string
}

/** One thing that is coming, in its own size: a tinted shape with a soft sweep that stops off screen. */
export function LoadingBlock({
  height = 120,
  width,
  label = 'Loading',
  delayMs = DEFAULT_SKELETON_DELAY_MS,
  exiting = false,
  className,
  style,
  testId,
}: LoadingBlockProps) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useDelayedVisible(delayMs)
  const offscreen = useOffscreenPause(ref)

  const size = (value: number | string) => (typeof value === 'number' ? `${value}px` : value)
  return (
    <div
      ref={ref}
      className={className ? `sx-loading-block ${className}` : 'sx-loading-block'}
      style={{ height: size(height), ...(width !== undefined ? { width: size(width) } : {}), ...style }}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-visible={visible ? 'true' : 'false'}
      data-exiting={exiting ? 'true' : undefined}
      data-offscreen={offscreen ? 'true' : undefined}
      data-testid={testId}
    />
  )
}

export interface PageSkeletonProps {
  shape?: PageShape
  label?: string
  /** Anti-flash delay in milliseconds before the skeleton fades in (default 150ms). */
  delayMs?: number
  /** Smoothly fades the skeleton out before removal. */
  exiting?: boolean
  testId?: string
}

const tiles = (count: number) => Array.from({ length: count }, (_, i) => <i key={i} />)

function TitlePlateSkeleton() {
  return (
    <span className="sx-skeleton-title">
      <i className="is-icon" />
      <i />
    </span>
  )
}

function renderShape(shape: PageShape) {
  switch (shape) {
    case 'home':
      return (
        <>
          <span className="sx-skeleton-home-greet">
            <i />
            <i />
          </span>
          <span className="sx-skeleton-home-board">
            <span className="sx-skeleton-home-hero">
              <i className="is-art" />
              <span className="sx-skeleton-words">
                <i />
                <i />
              </span>
              <i className="is-cta" />
            </span>
            <span className="sx-skeleton-home-side">
              <i />
              <i />
            </span>
          </span>
          <span className="sx-skeleton-home-row">{tiles(3)}</span>
        </>
      )

    case 'library':
      return (
        <>
          <i className="sx-skeleton-cover is-head" />
          <span className="sx-skeleton-who is-head">
            <i />
            <span className="sx-skeleton-words">
              <i />
            </span>
          </span>
          <span className="sx-skeleton-tools">
            <i />
            <i />
            <i />
          </span>
          <i className="sx-skeleton-label" />
          <span className="sx-skeleton-grid">{tiles(6)}</span>
        </>
      )

    case 'course':
      return (
        <>
          <span className="sx-skeleton-course-hero">
            <i className="is-cover" />
            <span className="sx-skeleton-course-meta">
              <i className="is-heading" />
              <i className="is-sub" />
              <i className="is-progress" />
              <i className="is-key" />
            </span>
          </span>
          <span className="sx-skeleton-course-map">
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i} className="sx-skeleton-course-node">
                <i className="is-badge" />
                <span className="sx-skeleton-words">
                  <i />
                  <i />
                </span>
              </span>
            ))}
          </span>
        </>
      )

    case 'lesson':
      return (
        <span className="sx-skeleton-lesson">
          <span className="sx-skeleton-lesson-bar">
            <i className="is-close" />
            <i className="is-track" />
            <i className="is-close" />
          </span>
          <span className="sx-skeleton-lesson-stage">
            <i className="is-prompt" />
            <i className="is-prompt-sub" />
            <i className="is-canvas" />
          </span>
          <span className="sx-skeleton-lesson-foot">
            <i className="is-check" />
          </span>
        </span>
      )

    case 'community':
      return (
        <>
          <span className="sx-skeleton-community-head">
            <i className="is-heading" />
            <i className="is-sub" />
          </span>
          <span className="sx-skeleton-tabs">{tiles(4)}</span>
          <i className="sx-skeleton-search-input" />
          <i className="sx-skeleton-community-banner" />
          <i className="sx-skeleton-label" />
          <span className="sx-skeleton-grid">{tiles(4)}</span>
        </>
      )

    case 'create':
      return (
        <>
          <TitlePlateSkeleton />
          <span className="sx-skeleton-tabs">{tiles(3)}</span>
          <span className="sx-skeleton-create-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i} className="sx-skeleton-create-card">
                <i className="is-thumb" />
                <span className="sx-skeleton-words">
                  <i />
                  <i />
                </span>
              </span>
            ))}
          </span>
        </>
      )

    case 'settings':
      return (
        <>
          <TitlePlateSkeleton />
          <span className="sx-skeleton-tabs is-centered">{tiles(4)}</span>
          <span className="sx-skeleton-settings-grid">
            <span className="sx-skeleton-settings-card">
              <i className="is-card-head" />
              <i className="is-row" />
              <i className="is-row" />
              <i className="is-row" />
            </span>
            <span className="sx-skeleton-settings-card">
              <i className="is-card-head" />
              <i className="is-row" />
              <i className="is-row" />
            </span>
          </span>
        </>
      )

    case 'profile':
      return (
        <>
          <i className="sx-skeleton-cover" />
          <span className="sx-skeleton-who">
            <i />
            <span className="sx-skeleton-words">
              <i />
              <i />
            </span>
          </span>
          <span className="sx-skeleton-tools is-profile">
            <i />
            <i />
            <i />
          </span>
          <span className="sx-skeleton-stats">{tiles(6)}</span>
          <span className="sx-skeleton-pair">{tiles(2)}</span>
        </>
      )

    case 'search':
      return (
        <>
          <i className="sx-skeleton-search-input" />
          <span className="sx-skeleton-chips">{tiles(4)}</span>
          <span className="sx-skeleton-search-list">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className="sx-skeleton-search-row">
                <i className="is-tile" />
                <span className="sx-skeleton-words">
                  <i />
                  <i />
                </span>
              </span>
            ))}
          </span>
        </>
      )

    case 'whats-new':
      return (
        <>
          <TitlePlateSkeleton />
          <span className="sx-skeleton-whats-new">
            {Array.from({ length: 3 }, (_, i) => (
              <span key={i} className="sx-skeleton-release">
                <i className="is-date" />
                <i className="is-heading" />
                <i className="is-line" />
                <i className="is-line is-short" />
              </span>
            ))}
          </span>
        </>
      )

    case 'page':
    default:
      return (
        <>
          <TitlePlateSkeleton />
          <span className="sx-skeleton-rows">{tiles(4)}</span>
        </>
      )
  }
}

/** A page that is still loading, drawn in the shape it will have, so it arrives without a jump. */
export function PageSkeleton({
  shape = 'page',
  label = 'Loading page',
  delayMs = DEFAULT_SKELETON_DELAY_MS,
  exiting = false,
  testId = 'page-loading',
}: PageSkeletonProps) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useDelayedVisible(delayMs)
  const offscreen = useOffscreenPause(ref)

  return (
    <div
      ref={ref}
      className="sx-skeleton"
      role="status"
      aria-busy="true"
      aria-label={label}
      data-shape={shape}
      data-visible={visible ? 'true' : 'false'}
      data-exiting={exiting ? 'true' : undefined}
      data-offscreen={offscreen ? 'true' : undefined}
      data-testid={testId}
    >
      {renderShape(shape)}
    </div>
  )
}
