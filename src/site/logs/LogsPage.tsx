import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useEscape } from '../core/escape'
import { Key } from '../ui/key'
import { useTwoPanes } from '../ui/panes'
import { LogView } from './LogView'
import './logsPage.css'

/** The logs on Alpha and Beta, from the foot of the menu. */
export function LogsPage() {
  const [open, setOpen] = useState<string | null>(null)
  const wide = useTwoPanes()
  const inside = open !== null && !wide
  useEscape(inside, () => setOpen(null))
  return (
    <main className="sx-logs-page" data-testid="page-logs">
      <h1 className="sx-sr-only">Logs</h1>
      {inside && <Key size="small" width="words" tone="quiet" data-testid="logs-back" onClick={() => setOpen(null)}><ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />All Logs</Key>}
      <LogView openId={open} onOpen={setOpen} />
    </main>
  )
}
