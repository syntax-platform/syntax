import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import './loading.css'

/** Default anti-flash delay so fast responses resolve straight to real content. */
export const DEFAULT_SKELETON_DELAY_MS = 150
/** How long a page may take before it says that it is loading. Until then you stay on the page you were on (lessonDoor.ts). */
export const PAGE_WAIT_MS = 300

let pageWaitImmediate = false

/** Set when navigation already waited `PAGE_WAIT_MS`, so PageWait appears calmly instead of staying blank twice. */
export function setPageWaitImmediate(immediate: boolean): void {
  pageWaitImmediate = immediate
}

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

/** A page whose own file is still on its way: one quiet shape on the page's ground, and only for a wait that is felt. */
export function PageWait({ label = 'Loading Page', delayMs }: { label?: string; delayMs?: number }) {
  const effectiveDelay = delayMs ?? (pageWaitImmediate ? 0 : PAGE_WAIT_MS)
  return <LoadingBlock className="sx-page-wait" height="min(44dvh, 400px)" delayMs={effectiveDelay} label={label} testId="page-loading" />
}
