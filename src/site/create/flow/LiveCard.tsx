import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

const LIVE_WIDTH = 640

/** A page drawn at full lesson width, shrunk to fit its card. Measured, so every browser agrees. */
export function LiveCard({ pageId, children }: { pageId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useLayoutEffect(() => {
    const frame = ref.current?.parentElement
    if (!frame) return
    const fit = () => {
      const width = frame.clientWidth
      if (width > 0) setScale(width / LIVE_WIDTH)
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(fit)
    watch.observe(frame)
    return () => watch.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className="sx-flow-card-live"
      data-testid={`flow-live-${pageId}`}
      aria-hidden="true"
      style={{ width: LIVE_WIDTH, transform: `scale(${scale})` }}
    >
      {children}
    </div>
  )
}
