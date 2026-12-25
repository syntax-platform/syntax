import { useEffect } from 'react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { logWarn } from '../core/log'
import { changesForChannel, changesSince, latestChangeForChannel, type Change } from './changes'

/** The id of the newest change this device has shown. */
export const WHATS_NEW_SEEN_KEY = 'syntax.whats-new.seen.v1'
/** How long it has to be in sight to count as seen. */
export const SEEN_AFTER_MS = 1000

/** Notes the newest change as seen. An older copy of Syntax, as from a cache, never takes that back. */
export function markWhatsNewSeen(storage: Storage = localStorage, channel: SyntaxChannel = getChannel()): void {
  const changes = changesForChannel(channel)
  if (!changes[0]) return
  try {
    const seen = storage.getItem(WHATS_NEW_SEEN_KEY)
    if (seen !== null && !changesSince(seen, changes).length) return
    storage.setItem(WHATS_NEW_SEEN_KEY, changes[0].id)
  } catch (error) {
    logWarn('whats-new', 'whats_new.seen_not_kept', "What's New could not note that it was seen, so it may show again.", { error: String(error) })
  }
}

/**
 * Everything that came since the version this person last saw, newest first. On a device that never showed any it is the
 * newest one, for an account from before it. For one that is newer there is nothing to tell, and it starts from here.
 */
export function unseenChanges(joined?: string, storage: Storage = localStorage, channel: SyntaxChannel = getChannel()): readonly Change[] {
  const newest = latestChangeForChannel(channel)
  if (!newest) return []
  try {
    const seen = storage.getItem(WHATS_NEW_SEEN_KEY)
    if (seen !== null) return changesSince(seen, changesForChannel(channel))
    if (joined && joined.slice(0, 10) < newest.date) return [newest]
    markWhatsNewSeen(storage, channel)
    return []
  } catch {
    // Storage cannot be read: showing it every visit would be worse than not showing it.
    return []
  }
}

/** Marks What's New as seen once it has been in front of someone for a moment, and not in a tab behind another. */
export function useSeenOnScreen(shown: boolean, channel: SyntaxChannel = getChannel()): void {
  useEffect(() => {
    if (!shown) return
    let timer: number | undefined
    const look = () => {
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => markWhatsNewSeen(localStorage, channel), SEEN_AFTER_MS)
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [shown, channel])
}
