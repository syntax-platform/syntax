import { Component, type ReactNode } from 'react'
import { logWarn } from '../../site/core/log'

/** If Sema's drawing throws, the page carries on without Sema. */
export class SemaBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: unknown): void {
    logWarn('landing', 'landing.sema_failed', 'Sema could not be drawn on the landing page.', {
      error: error instanceof Error ? error.message : String(error),
    })
  }

  render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
