import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { logInfo } from '../core/log'
import { IconButton } from '../ui/action'
import { useOverlayPresence } from '../ui/overlayPresence'
import { Sheet } from '../ui/sheet'
import { useAi } from './aiStore'
import { ActivityPanel } from './ActivityPanel'
import { AiMark } from './AiMark'
import './activity.css'

const PANEL_TITLE = 'Your AI'

export interface AiActivityButtonProps {
  onNavigate: (path: string) => void
  /** A phone opens a sheet from the bottom; a desk opens a panel under the button. */
  placement?: 'desk' | 'phone'
}

/**
 * The way to what your AIs are doing, from anywhere. It wears the mark of the AI that worked last, with a
 * dot while it works. With no AI connected and no work today it is not there at all.
 */
export function AiActivityButton({ onNavigate, placement = 'desk' }: AiActivityButtonProps) {
  const state = useAi()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const newest = state.activity.jobs[0]
  const connected = state.connections.status === 'ready' ? state.connections.list : []
  const name = newest?.aiName ?? connected[0]?.name
  const working = newest?.state === 'working'
  const close = useCallback(() => setOpen(false), [])

  if (!name) return null
  const panel = <ActivityPanel state={state} onNavigate={onNavigate} onClose={close} />
  return (
    <div className="sx-ai-activity">
      <IconButton
        ref={button}
        aria-label={working ? `${name} is working. See what it is doing` : 'See what your AI did'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        data-testid="ai-activity-button"
        onClick={() => {
          if (!open) logInfo('ai', 'ai.activity_opened', 'Opened the AI activity panel.', { working })
          setOpen(value => !value)
        }}
      >
        <AiMark name={name} size={40} live={working} />
      </IconButton>
      {placement === 'phone' ? (
        <Sheet open={open} onClose={close} title={PANEL_TITLE} description="What your AI is doing in Syntax" testId="ai-activity-panel">
          {panel}
        </Sheet>
      ) : (
        <DeskPanel id={panelId} open={open} anchor={button} onClose={close}>
          {panel}
        </DeskPanel>
      )}
    </div>
  )
}

/** A panel under its button. It does not cover or lock the page, so the work can be watched beside it. */
function DeskPanel({
  id,
  open,
  anchor,
  onClose,
  children,
}: {
  id: string
  open: boolean
  anchor: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
  children: React.ReactNode
}) {
  const presence = useOverlayPresence<HTMLDivElement>(open)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    panel.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      // Escape belongs to a dialog opened from the panel first.
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('.sx-dialog')) return
      onClose()
      anchor.current?.focus()
    }
    const onPress = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target || panel.current?.contains(target) || anchor.current?.contains(target) || target.closest('.sx-dialog-backdrop')) return
      onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPress)
    }
  }, [open, onClose, anchor])

  if (!presence.present) return null
  return (
    <div
      ref={node => {
        panel.current = node
        presence.setNode(node)
      }}
      id={id}
      role="dialog"
      aria-label={PANEL_TITLE}
      tabIndex={-1}
      className="sx-ai-panel"
      data-state={presence.state}
      data-testid="ai-activity-panel"
    >
      <h2 className="sx-ai-panel-title">{PANEL_TITLE}</h2>
      {children}
    </div>
  )
}
