import { useSyncExternalStore } from 'react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { logInfo, logWarn } from '../core/log'
import { readHasEverHadCourse } from '../welcome/hadCourse'
import { latestChangeForChannel } from './changes'

/** The newest change this device has been shown. */
export const WHATS_NEW_SEEN_KEY = 'syntax.whats-new.seen.v1'

let isOpen = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(listener => listener())

export function openWhatsNew(from: string): void {
  if (isOpen) return
  isOpen = true
  logInfo('whats-new', 'whats_new.opened', "Opened What's New.", { from })
  emit()
}

export function closeWhatsNew(): void {
  if (!isOpen) return
  isOpen = false
  markWhatsNewSeen()
  emit()
}

export function useWhatsNewOpen(): boolean {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => isOpen,
    () => false,
  )
}

function readSeen(storage: Storage): string | null {
  return storage.getItem(WHATS_NEW_SEEN_KEY)
}

export function markWhatsNewSeen(storage: Storage = localStorage, channel: SyntaxChannel = getChannel()): void {
  const newest = latestChangeForChannel(channel)?.id
  if (!newest) return
  try {
    storage.setItem(WHATS_NEW_SEEN_KEY, newest)
  } catch (error) {
    logWarn('whats-new', 'whats_new.seen_not_kept', "What's New could not note that it was seen, so it may show again.", { error: String(error) })
  }
}

/**
 * Whether What's New should open by itself: once per update, for someone who was here before it.
 * A device that has never had a lesson has nothing to compare with, so it is marked seen quietly.
 */
export function whatsNewIsDue(
  storage: Storage = localStorage,
  wasHereBefore = readHasEverHadCourse(),
  channel: SyntaxChannel = getChannel(),
): boolean {
  const newest = latestChangeForChannel(channel)?.id
  if (!newest) return false
  try {
    const seen = readSeen(storage)
    if (seen === newest) return false
    if (seen === null && !wasHereBefore) {
      markWhatsNewSeen(storage, channel)
      return false
    }
    return true
  } catch {
    // Storage cannot be read: showing it every visit would be worse than not showing it.
    return false
  }
}

export function resetWhatsNewForTest(): void {
  isOpen = false
  emit()
}
