// The ⋮ beside the title wherever an AI is connected: one item, Copy MCP URL, for people who add Syntax to
// an AI by hand (owner, 2026-12-21). The copy confirms in place, then the menu closes by itself.
import { useEffect, useId, useRef, useState } from 'react'
import { Check, Copy, MoreVertical } from 'lucide-react'
import { copyText } from '../core/copyText'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { MenuItem, MenuPanel } from '../ui/menu'
import { mcpAddress } from './connect/routes'

/** How long "Copied" shows before the menu closes. */
const COPIED_MS = 900

export function CreateMoreButton() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setOpen(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  useEffect(() => {
    if (open) setCopied(false)
  }, [open])

  function copy() {
    if (copied) return
    void copyText(mcpAddress(), 'create').then(result => {
      if (result === 'copied') {
        logInfo('create', 'create.mcp_url_copied', "Copied Syntax's MCP URL.")
        setCopied(true)
        return
      }
      setOpen(false)
      logWarn('create', 'create.copy_refused', "The browser did not copy Syntax's MCP URL.")
      notify('The browser did not copy it. Try again, or use Add to Claude.', { tone: 'error', source: 'create' })
    })
  }

  return (
    <span className="sx-create-more">
      <button
        ref={button}
        type="button"
        className="sx-icon-btn sx-create-more-btn"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-testid="create-ai-more"
        onClick={() => setOpen(value => !value)}
      >
        <MoreVertical size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <MenuPanel
        open={open}
        onClose={restoreFocus => {
          setOpen(false)
          if (restoreFocus) {
            requestAnimationFrame(() => {
              const at = document.activeElement
              if (!at || at === document.body || at === button.current || at.closest?.('[role="menu"]')) {
                button.current?.focus()
              }
            })
          }
        }}
        id={menuId}
        ariaLabel="More"
        align="end"
        anchorRef={button}
        testId="create-ai-more-menu"
        className="sx-create-more-menu"
      >
        <MenuItem
          icon={copied ? <Check size={16} strokeWidth={2.4} /> : <Copy size={16} strokeWidth={2} />}
          onSelect={copy}
          testId="create-copy-mcp-url"
        >
          <span aria-live="polite">{copied ? 'Copied' : 'Copy MCP URL'}</span>
        </MenuItem>
      </MenuPanel>
    </span>
  )
}
