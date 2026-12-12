import { rereadDemoFlag } from '../../account/accountState'
import { CLOUD_SYNC_APPLIED_EVENT } from '../sync/clerkSync'
import { HOME_RECENCY_EVENT, LESSON_ACTIVITY_EVENT, SITE_COURSES_EVENT } from '../../courses'
import { logInfo, logWarn } from '../log'
import { applyColorMode, readColorModePreference } from '../theme/colorMode'

export interface ParsedSyntaxBackup {
  data: Record<string, string>
}

function isSyntaxKey(key: string): boolean {
  return key.startsWith('syntax')
}

/**
 * A backup is the file Download Backup writes: version 1, and a map of
 * this device's `syntax` keys to their saved text.
 */
export function parseSyntaxBackup(text: string): ParsedSyntaxBackup | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return rejectBackup('not-json')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return rejectBackup('not-an-object')
  const record = parsed as Record<string, unknown>
  if (record.version !== 1) {
    return rejectBackup(record.version === undefined ? 'missing-version' : 'old-version')
  }
  const data = record.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return rejectBackup('missing-data')
  const keys: Record<string, string> = {}
  for (const [key, value] of Object.entries(data)) {
    if (!isSyntaxKey(key) || typeof value !== 'string') return rejectBackup('bad-entry')
    keys[key] = value
  }
  return { data: keys }
}

function rejectBackup(reason: string): null {
  logWarn('profile', 'profile.backup_unreadable', 'A backup file could not be read.', { reason })
  return null
}

/**
 * Replaces this device's `syntax` keys with the backup. On a failed write,
 * the keys that were here are put back.
 */
export function applySyntaxBackup(data: Record<string, string>): boolean {
  const snapshot = new Map<string, string>()
  try {
    const existing: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key && isSyntaxKey(key)) existing.push(key)
    }
    for (const key of existing) {
      const value = localStorage.getItem(key)
      if (value !== null) snapshot.set(key, value)
    }
    for (const key of existing) {
      if (!(key in data)) localStorage.removeItem(key)
    }
    for (const [key, value] of Object.entries(data)) {
      if (!isSyntaxKey(key)) throw new Error('bad key')
      localStorage.setItem(key, value)
    }
    return true
  } catch (err) {
    let rollbackFailed = false
    try {
      const written = new Set<string>()
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i)
        if (key && isSyntaxKey(key)) written.add(key)
      }
      for (const key of written) {
        if (!snapshot.has(key)) localStorage.removeItem(key)
      }
      for (const [key, value] of snapshot) {
        localStorage.setItem(key, value)
      }
    } catch {
      rollbackFailed = true
    }
    logWarn('profile', 'profile.backup_restore_failed', 'A backup could not replace what is saved on this device.', {
      error: err instanceof Error ? err.message : String(err),
      rollbackFailed,
    })
    return false
  }
}

/** Tells the open pages the device keys changed, then reloads so every screen reads them. */
export function finishBackupRestore(keyCount: number): void {
  logInfo('profile', 'profile.backup_restored', 'Restored a backup onto this device.', { keyCount })
  rereadDemoFlag()
  applyColorMode(readColorModePreference())
  if (typeof window === 'undefined') return
  for (const name of [CLOUD_SYNC_APPLIED_EVENT, SITE_COURSES_EVENT, LESSON_ACTIVITY_EVENT, HOME_RECENCY_EVENT]) {
    window.dispatchEvent(new CustomEvent(name))
  }
  try {
    window.location.reload()
  } catch (err) {
    logWarn('profile', 'profile.backup_reload_failed', 'The backup is saved. This page could not reload to show it.', {
      error: err instanceof Error ? err.message : String(err),
    })
  }
}
