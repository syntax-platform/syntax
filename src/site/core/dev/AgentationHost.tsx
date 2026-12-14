import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import type { SyntaxChannel } from '../channel'
import { whenCalm } from '../whenCalm'
import { DevStatePanel } from './DevStatePanel'
import { isDevStatesEnabled } from './devStateStore'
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

/**
 * The Agentation feedback toolbar, on Dev, Beta and local builds. On Dev and local it also
 * carries a States button that opens the States panel (DevStatePanel). Phones get it too, so
 * every state can be checked at phone size. The route props are kept for callers; the panel
 * reads the address itself.
 */
export function AgentationHost({ channel, fullscreen = false }: AgentationHostProps) {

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
      {overlayReady && (
        <AgentationErrorBoundary>
          <Suspense fallback={null}>
            <LazyAgentationOverlay channel={channel} statesEnabled={isDevStatesEnabled(channel)} fullscreen={fullscreen} />
          </Suspense>
        </AgentationErrorBoundary>
      )}
      <DevStatePanel channel={channel} />
      <LogViewer channel={channel} />
    </div>
  )
}
