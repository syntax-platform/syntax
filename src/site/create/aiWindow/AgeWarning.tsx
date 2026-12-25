// Shown in the card inside Claude until it is answered. Anthropic may disable an account that shows "indicators of minor
// activity" and does not publish what they are (support.claude.com 15171100, read on 2026-12-25), so it says "can".
import { useState } from 'react'
import { Key } from '../../ui/key'

const KEY = 'syntax.claude-age-warning.v1'

export function AgeWarning() {
  const [open, setOpen] = useState(() => {
    try { return !localStorage.getItem(KEY) } catch { return true }
  })
  if (!open) return null
  const never = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* a chat that keeps nothing shows it again on the next card */ }
    setOpen(false)
  }
  return (
    <aside className="sx-card-warning" aria-label="Warning" data-testid="card-age-warning">
      <p><strong>Warning:</strong> Claude can automatically ban people if it detects anything remotely related to under 18 activity. For example, studying schoolwork. Phrase your prompts accordingly.</p>
      <Key size="small" width="words" onClick={never} data-testid="card-age-never">Don't Show Again</Key>
    </aside>
  )
}
