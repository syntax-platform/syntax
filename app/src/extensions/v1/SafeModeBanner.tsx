import { ACTION_LABELS, messages } from '@syntax/api'
import { startDiagnostics } from '../../core/diagnostics'
import { useExtensions } from './index'

/** Leaving resets the failed-start count and drops the Safe Mode flags from the address. */
function leaveSafeMode() {
  startDiagnostics().journal.markExitSafeMode()
  const url = new URL(window.location.href)
  for (const flag of ['safeMode', 'safe']) url.searchParams.delete(flag)
  url.hash = '#/library'
  window.history.replaceState(null, '', url)
  window.location.reload()
}

export function SafeModeBanner() {
  const { decision } = useExtensions()
  if (!decision || decision.mode === 'normal') return null
  const copy = messages.SAFE_MODE_ENTERED
  const body = decision.reason === 'manual' ? 'You chose Safe Mode, so every extension is paused. Your progress is safe.' : copy.body
  return (
    <section className="sx-safe-mode" role="status" aria-label={copy.title}>
      <p>
        <strong>{copy.title}.</strong> {body}
      </p>
      <button type="button" onClick={leaveSafeMode}>
        {ACTION_LABELS.leaveSafeMode}
      </button>
    </section>
  )
}
