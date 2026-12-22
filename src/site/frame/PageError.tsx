import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorScreen } from '../components/ErrorScreen'
import type { SyntaxChannel } from '../core/channel'
import { logError } from '../core/log'

interface SitePageErrorBoundaryProps {
  resetKey: string
  channel: SyntaxChannel
  isHome?: boolean
  onRetry?: () => void
  onGoHome: () => void
  onOpenLibrary: () => void
  children: ReactNode
}

interface SitePageErrorBoundaryState {
  error: Error | null
  componentStack: string | null
}

export class SitePageErrorBoundary extends Component<
  SitePageErrorBoundaryProps,
  SitePageErrorBoundaryState
> {
  state: SitePageErrorBoundaryState = { error: null, componentStack: null }

  static getDerivedStateFromError(error: Error): Partial<SitePageErrorBoundaryState> {
    return { error }
  }

  componentDidUpdate(prevProps: SitePageErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, componentStack: null })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const componentStack = info.componentStack?.trim() ?? null
    this.setState({ componentStack })
    logError('frame', 'frame.screen_error', 'A screen failed to render inside the site frame.', {
      pageKey: this.props.resetKey,
      error: error.message,
      stack: error.stack,
      componentStack: componentStack?.slice(0, 600),
    })
  }

  private handleRetry = () => {
    this.props.onRetry?.()
    this.setState({ error: null, componentStack: null })
  }

  render(): ReactNode {
    if (this.state.error) {
      if (this.props.isHome) {
        return (
          <ErrorScreen
            heading="Home didn't load"
            error={this.state.error}
            componentStack={this.state.componentStack}
            channel={this.props.channel}
            primaryLabel="Try Again"
            onPrimary={this.handleRetry}
            secondaryLabel="Open Your Library"
            onSecondary={this.props.onOpenLibrary}
            testId="page-error-state"
          />
        )
      }
      return (
        <ErrorScreen
          heading="This screen didn't load"
          copy="The rest of Syntax still works. Try loading this screen again or go back to Home."
          error={this.state.error}
          componentStack={this.state.componentStack}
          channel={this.props.channel}
          primaryLabel="Try Again"
          onPrimary={this.handleRetry}
          secondaryLabel="Go Home"
          onSecondary={this.props.onGoHome}
          testId="page-error-state"
        />
      )
    }

    return this.props.children
  }
}
