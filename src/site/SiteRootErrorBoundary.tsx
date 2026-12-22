import { Component, type ErrorInfo, type ReactNode } from 'react'
import { leaveBoot } from './core/boot'
import { getChannel, type SyntaxChannel } from './core/channel'
import { ErrorScreen } from './components/ErrorScreen'
import { logError, logInfo } from './core/log'

export interface SiteRootErrorBoundaryProps {
  channel?: SyntaxChannel
  children: ReactNode
}

interface SiteRootErrorBoundaryState {
  error: Error | null
  componentStack: string | null
}

export class SiteRootErrorBoundary extends Component<
  SiteRootErrorBoundaryProps,
  SiteRootErrorBoundaryState
> {
  state: SiteRootErrorBoundaryState = { error: null, componentStack: null }

  static getDerivedStateFromError(error: Error): Partial<SiteRootErrorBoundaryState> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const componentStack = info.componentStack?.trim() ?? null
    this.setState({ componentStack })
    void leaveBoot()
    logError('app', 'app.unhandled_error', 'Syntax hit an unexpected error.', {
      error: error.message,
      stack: error.stack,
      componentStack: componentStack?.slice(0, 600),
    })
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <main className="sx-site-root">
          <ErrorScreen
            heading="Syntax couldn't load"
            copy="Your saved courses and settings are still on this device. Try loading again."
            error={this.state.error}
            componentStack={this.state.componentStack}
            channel={this.props.channel ?? getChannel()}
            primaryLabel="Try Again"
            onPrimary={() => this.setState({ error: null, componentStack: null })}
            secondaryLabel="Reload"
            onSecondary={() => {
              logInfo('app', 'app.reload_requested', 'Reloading after an unexpected error.')
              window.location.reload()
            }}
            testId="app-error-state"
            fullPage={true}
          />
        </main>
      )
    }

    return this.props.children
  }
}
