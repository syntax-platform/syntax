import { isSyntaxKey, readBackupKeys } from './backupKeys'
import { CLOUD_SYNC_APPLIED_EVENT } from '../sync/syncState'
import { HOME_RECENCY_EVENT, LESSON_ACTIVITY_EVENT, SITE_COURSES_EVENT } from '../../courses'
import { logInfo, logWarn } from '../log'
import { applyColorMode, readColorModePreference } from '../theme/colorMode'

export interface ParsedSyntaxBackup {
  data: Record<string, string>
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
    if (!key.startsWith('syntax') || typeof value !== 'string') return rejectBackup('bad-entry')
    // Older backups also picked up keys that only look like ours. The rest of the file is still good.
    if (!isSyntaxKey(key)) continue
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
  if (Object.entries(data).some(([key, value]) => !isSyntaxKey(key) || typeof value !== 'string')) {
    rejectBackup('bad-entry')
    return false
  }
  const undo: Array<() => void> = []
  try {
    const before = readBackupKeys()
    for (const [key, value] of Object.entries(before)) {
      if (Object.hasOwn(data, key)) continue
      localStorage.removeItem(key)
      undo.push(() => localStorage.setItem(key, value))
    }
    for (const [key, value] of Object.entries(data)) {
      const old = before[key]
      if (old === value) continue
      localStorage.setItem(key, value)
      undo.push(() => old === undefined ? localStorage.removeItem(key) : localStorage.setItem(key, old))
    }
    return true
  } catch (err) {
    let rollbackFailed = false
    for (const restore of undo.reverse()) {
      try {
        restore()
      } catch {
        rollbackFailed = true
      }
    }
    logWarn('profile', 'profile.backup_restore_failed', 'A backup could not replace what is saved on this device.', {
      error: err instanceof Error ? err.message : String(err),
      rollbackFailed,
    })
    return false
  }
}

/** Downloads this device's Syntax keys as a version 1 JSON backup file. */
export function downloadSyntaxBackup(): boolean {
  try {
    const data = readBackupKeys()
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        data,
      },
      null,
      2,
    )
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dateStamp = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `syntax-backup-${dateStamp}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    logInfo('search', 'search.backup_downloaded', 'Downloaded local Syntax backup.', {
      keyCount: Object.keys(data).length,
    })
    return true
  } catch {
    return false
  }
}

/** Tells the open pages the device keys changed, then reloads so every screen reads them. */
export function finishBackupRestore(keyCount: number): void {
  logInfo('profile', 'profile.backup_restored', 'Restored a backup onto this device.', { keyCount })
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
