// Claude's own age rule, said in Claude itself, over the first course a person makes there. What it says is from
// support.claude.com 13117299 and 15171100, read on 2026-12-25; Anthropic does not publish what its checks look for.
import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Key } from '../../ui/key'

const KEY = 'syntax.claude-age-warning.v1'

/** A chat may refuse its cards any storage. The warning then comes back on the next card, which is better than never. */
function answered(): boolean {
  try { return !!(localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)) } catch { return false }
}
function remember(where: () => Storage) {
  try { where().setItem(KEY, '1') } catch { /* it is shown again */ }
}

export function AgeWarning() {
  const [open, setOpen] = useState(() => !answered())
  if (!open) return null
  const close = (where: () => Storage) => { remember(where); setOpen(false) }
  return (
    <section className="sx-card-warning" aria-labelledby="sx-card-warning-name" data-testid="card-age-warning">
      <TriangleAlert aria-hidden="true" />
      <div>
        <h3 id="sx-card-warning-name">Warning: Claude Automatically Locks Accounts It Thinks Are Under 18</h3>
        <p>Claude is only for people 18 and over. Anthropic does not say what its checks look for, so even studying schoolwork could count. Adults report being locked out by mistake until they prove their age.</p>
        <p>Under 18? Use Syntax without Claude. Every course plays there.</p>
        <div>
          <Key size="small" width="words" className="is-quiet" onClick={() => close(() => localStorage)} data-testid="card-age-never">Don't Show Again</Key>
          <Key size="small" width="words" onClick={() => close(() => sessionStorage)}>I Understand</Key>
        </div>
      </div>
    </section>
  )
}
