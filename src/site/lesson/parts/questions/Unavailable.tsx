import { useEffect } from 'react'
import { logWarn } from '../../../core/log'

/** A question the checker should have stopped. Say what to do, and keep a record. */
export function Unavailable({ kind }: { kind: string }) {
  useEffect(() => {
    logWarn('lesson', 'lesson.page_unreadable', 'This question could not be shown. Continue to the next page.', { kind })
  }, [kind])
  return (
    <p className="sx-page-note is-retry" role="status">
      This question could not be shown. Continue to the next page.
    </p>
  )
}
