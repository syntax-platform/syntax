import { logInfo, logWarn } from '../log'
import { groupOf, storedKeysOf } from './saved'

const FLAG = 'syntax.demo.active.v1'
const COPY = 'syntax.demo.device-backup.v1'

/**
 * Syntax once had a demo account. It put this device's own progress aside in a copy and filled the same keys with
 * made-up work. The demo is gone, so a browser that still holds one gets its own progress back, once, before anything
 * reads it (DECISIONS N1xx). A copy that cannot be read is kept for recovery.
 */
export function endOldDemo(): void {
  try {
    if (localStorage.getItem(FLAG) === null) return
    let copy: Record<string, string | null> | null = null
    try {
      const saved = JSON.parse(localStorage.getItem(COPY) ?? 'null') as { version?: unknown; keys?: unknown } | null
      const keys = saved?.version === 1 && saved.keys && typeof saved.keys === 'object' ? (saved.keys as Record<string, unknown>) : null
      if (keys && Object.entries(keys).every(([key, value]) => groupOf(key) === 'learning' && (value === null || typeof value === 'string')))
        copy = keys as Record<string, string | null>
    } catch {
      copy = null
    }
    // The demo's work goes, whatever became of the copy. Copies from before drafts were put aside leave those alone.
    for (const key of storedKeysOf('learning')) if (!copy || key in copy || key.startsWith('syntax-flow-added:')) localStorage.removeItem(key)
    for (const [key, value] of Object.entries(copy ?? {})) if (value !== null) localStorage.setItem(key, value)
    if (copy) localStorage.removeItem(COPY)
    localStorage.removeItem(FLAG)
    if (copy) logInfo('account', 'account.old_demo_ended', 'The demo account is gone. Your own saved work is back.')
    else logWarn('account', 'account.old_demo_copy_unreadable', 'The demo account is gone, and the copy of your work could not be read. It is kept.')
  } catch (error) {
    logWarn('account', 'account.old_demo_not_ended', 'The old demo could not be closed. Syntax tries again on the next visit.', {
      reason: error instanceof Error ? error.message : String(error),
    })
  }
}

endOldDemo()
