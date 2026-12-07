import { Component, type ErrorInfo, type ReactNode } from 'react'
import { logError } from './log'

interface SiteRootErrorBoundaryProps {
  children: ReactNode
}

interface SiteRootErrorBoundaryState {
  error: Error | null
}

export class SiteRootErrorBoundary extends Component<
  SiteRootErrorBoundaryProps,
  SiteRootErrorBoundaryState
> {
  state: SiteRootErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): SiteRootErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logError('app', 'app.unhandled_error', 'Syntax hit an unexpected error.', {
      error: error.message,
      componentStack: info.componentStack?.trim().slice(0, 300),
    })
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <main className="sx-site-root" role="alert" data-testid="app-error-state">
          <section className="sx-state-block">
            <h1 className="sx-state-heading">Syntax couldn&apos;t load</h1>
            <p className="sx-state-copy">
              Your saved courses and settings are still on this device. Try loading again.
            </p>
            <div className="sx-state-actions">
              <button
                type="button"
                className="sx-site-btn-primary sx-pressable"
                onClick={() => this.setState({ error: null })}
              >
                Try again
              </button>
            </div>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
