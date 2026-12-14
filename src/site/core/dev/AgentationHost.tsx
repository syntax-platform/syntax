import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import type { SyntaxChannel } from '../channel'
import { whenCalm } from '../whenCalm'
import { DevStatePanel } from './DevStatePanel'
import { LogViewer } from './LogViewer'

const LazyAgentationOverlay = lazy(() => import('./AgentationOverlay'))

export function shouldLoadAgentation(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'beta' || channel === 'local'
}

class AgentationErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}

export interface AgentationHostProps {
  channel: SyntaxChannel
  currentRoute?: string
  fullscreen?: boolean
  onNavigate?: (path: string) => void
}

export function AgentationHost({
  channel,
  currentRoute = '/',
  fullscreen = false,
  onNavigate,
}: AgentationHostProps) {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 768 : true,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 769px)')
    const sync = () => setIsDesktop(mq.matches || window.innerWidth > 768)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // The overlay's mount and its scroll handler cost a lot on a busy page, so
  // it starts at the first calm moment after load, not during it.
  const [overlayReady, setOverlayReady] = useState(false)
  useEffect(() => {
    if (!shouldLoadAgentation(channel)) return
    return whenCalm(() => setOverlayReady(true))
  }, [channel])

  if (!shouldLoadAgentation(channel)) {
    return null
  }

  return (
    <div data-testid="agentation-host" data-channel={channel}>
      {isDesktop && overlayReady && (
        <AgentationErrorBoundary>
          <Suspense fallback={null}>
            <LazyAgentationOverlay channel={channel} />
          </Suspense>
        </AgentationErrorBoundary>
      )}
      <DevStatePanel
        channel={channel}
        currentRoute={currentRoute}
        fullscreen={fullscreen}
        onNavigate={onNavigate}
      />
      <LogViewer channel={channel} />
    </div>
  )
}
