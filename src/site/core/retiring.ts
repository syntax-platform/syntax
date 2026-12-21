// Telling someone that an old thing they still had is past its cut-off (packages/course/src/retiring.ts): once, in
// plain words, with what to do. It waits a moment so the notice has somewhere to show.
import { RETIRING, type RetiringId } from '@syntax-platform/course/retiring'
import { notify } from '../notice/notify'
import { logWarn } from './log'

const TELL_AFTER_MS = 1500
const told = new Set<RetiringId>()

export function tellRetired(id: RetiringId): void {
  const { after } = RETIRING[id]
  logWarn('retiring', 'retiring.cut_off', after, { id })
  if (told.has(id) || typeof window === 'undefined') return
  told.add(id)
  window.setTimeout(() => notify(after, { id: `retiring-${id}`, source: 'retiring' }), TELL_AFTER_MS)
}
