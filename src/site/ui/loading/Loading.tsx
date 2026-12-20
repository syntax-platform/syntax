import { useEffect, useRef, useState, type CSSProperties } from 'react'
import './loading.css'

export interface LoadingBlockProps {
  height?: number | string
  width?: number | string
  label?: string
  className?: string
  style?: CSSProperties
  testId?: string
}

/** One thing that is coming, in its own size: a tinted shape with a soft sweep that stops off screen. */
export function LoadingBlock({ height = 120, width, label = 'Loading', className, style, testId }: LoadingBlockProps) {
  const ref = useRef<HTMLDivElement>(null)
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
  }, [])

  const size = (value: number | string) => (typeof value === 'number' ? `${value}px` : value)
  return (
    <div
      ref={ref}
      className={className ? `sx-loading-block ${className}` : 'sx-loading-block'}
      style={{ height: size(height), ...(width !== undefined ? { width: size(width) } : {}), ...style }}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-offscreen={offscreen ? 'true' : undefined}
      data-testid={testId}
    />
  )
}

/** The shapes a whole page can wait in: Library and Profile have their own, any other page a title and rows. */
export type PageShape = 'library' | 'profile' | 'page'

const tiles = (count: number) => Array.from({ length: count }, (_, i) => <i key={i} />)

/** A page that is still loading, drawn in the shape it will have, so it arrives without a jump. */
export function PageSkeleton({ shape = 'page', label = 'Loading page' }: { shape?: PageShape; label?: string }) {
  return (
    <div className="sx-skeleton" role="status" aria-busy="true" aria-label={label} data-testid="page-loading">
      {shape === 'profile' ? (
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
      ) : (
        <>
          {shape === 'library' ? (
            <>
              <i className="sx-skeleton-cover is-head" />
              <span className="sx-skeleton-who is-head">
                <i />
                <span className="sx-skeleton-words">
                  <i />
                </span>
              </span>
            </>
          ) : (
            <span className="sx-skeleton-title">
              <i className="is-icon" />
              <i />
            </span>
          )}
          {shape === 'page' ? (
            <span className="sx-skeleton-rows">{tiles(4)}</span>
          ) : (
            <>
              <span className="sx-skeleton-tools">
                <i />
                <i />
                <i />
              </span>
              <i className="sx-skeleton-label" />
              <span className="sx-skeleton-grid">{tiles(6)}</span>
            </>
          )}
        </>
      )}
    </div>
  )
}
