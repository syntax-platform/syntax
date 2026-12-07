import { Component, Suspense, useSyncExternalStore, type ErrorInfo, type ReactNode } from 'react'
import { logError } from '../log'
import { getSlotEntries, subscribeSlots } from './registry'

interface SlotErrorBoundaryProps {
  slotName: string
  entryId: string
  entryLabel: string
  children: ReactNode
}

interface SlotErrorBoundaryState {
  failed: boolean
}

class SlotErrorBoundary extends Component<SlotErrorBoundaryProps, SlotErrorBoundaryState> {
  state: SlotErrorBoundaryState = { failed: false }

  static getDerivedStateFromError(): SlotErrorBoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logError(
      'slots',
      'slots.entry_error',
      `Slot entry "${this.props.entryLabel}" failed in "${this.props.slotName}".`,
      {
        slot: this.props.slotName,
        entryId: this.props.entryId,
        entryLabel: this.props.entryLabel,
        error: error.message,
        componentStack: info.componentStack?.trim().slice(0, 300),
      },
    )
  }

  private handleRetry = () => {
    this.setState({ failed: false })
  }

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <span
          className="sx-slot-error"
          role="status"
          data-slot-error={this.props.entryId}
        >
          <span>{this.props.entryLabel} couldn&apos;t load.</span>
          <button
            type="button"
            className="sx-slot-retry"
            onClick={this.handleRetry}
          >
            Try again
          </button>
        </span>
      )
    }

    return this.props.children
  }
}

export interface SlotProps {
  name: string
  props?: Record<string, unknown>
  className?: string
}

export function Slot({ name, props, className }: SlotProps) {
  const entries = useSyncExternalStore(
    subscribeSlots,
    () => getSlotEntries(name),
    () => getSlotEntries(name),
  )

  if (entries.length === 0) {
    return null
  }

  return (
    <div
      className={className ? `sx-slot ${className}` : 'sx-slot'}
      data-slot-name={name}
    >
      {entries.map(entry => {
        const EntryComponent = entry.Component
        return (
          <SlotErrorBoundary
            key={entry.id}
            slotName={name}
            entryId={entry.id}
            entryLabel={entry.label}
          >
            <Suspense fallback={null}>
              <EntryComponent {...(props ?? {})} />
            </Suspense>
          </SlotErrorBoundary>
        )
      })}
    </div>
  )
}
