// Floating Paper-style Connected AI popover card.
import type { ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ExternalLink, Unplug, X } from 'lucide-react'

export interface AgentCardProps {
  open: boolean
  still: boolean
  aiName: string
  connected: boolean
  making: boolean
  brandIcon: ReactNode
  onClose: () => void
  onOpenInCreate: () => void
  onDisconnect?: () => void
}

export function AgentCard({
  open,
  still,
  aiName,
  connected,
  making,
  brandIcon,
  onClose,
  onOpenInCreate,
  onDisconnect,
}: AgentCardProps) {
  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="agent-card"
          className="sx-paper-agent-card"
          data-testid="ai-window-agent-card"
          initial={{ opacity: 0, y: still ? 0 : -6, scale: still ? 1 : 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: still ? 0 : -6, scale: still ? 1 : 0.96 }}
          transition={{ duration: still ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="sx-paper-agent-card-top">
            <span className="sx-paper-agent-card-logo">{brandIcon}</span>
            <div className="sx-paper-agent-card-info">
              <strong>
                {aiName} {connected ? 'Connected' : 'Disconnected'}
              </strong>
              <span>{connected ? 'Connected via Syntax MCP' : 'Reconnect in Syntax Create'}</span>
            </div>
            <button type="button" className="sx-paper-card-x" onClick={onClose} aria-label="Close">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="sx-paper-agent-card-desc">
            {making
              ? `${aiName} is editing this draft live. You can play any page or edit wording without stopping it.`
              : 'Your draft is synced to your Syntax account. Open Syntax Create for full studio controls and run history.'}
          </p>
          <div className="sx-paper-agent-card-actions">
            <button type="button" className="sx-paper-card-btn is-primary" onClick={onOpenInCreate}>
              <span>Open in Syntax Create</span>
              <ExternalLink size={12} aria-hidden="true" />
            </button>
            {connected && onDisconnect && (
              <button
                type="button"
                className="sx-paper-card-btn"
                onClick={() => {
                  onClose()
                  onDisconnect()
                }}
              >
                <Unplug size={12} aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
