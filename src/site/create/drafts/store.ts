// Courses the learner is still making, kept on this device. Another tab hears the
// storage event and reads the same list. A full device fails in words, and the old list stays.
import { logInfo, logWarn } from '../../core/log'
import { setAside } from '../../core/storage/setAside'
import type { AiName, Ask, Draft, DraftStore } from '../contract'

export const DRAFTS_STORAGE_KEY = 'syntax.create.drafts.v1'

const FULL_SAY = 'This device is full, so this course could not be saved. Free some space, then try again.'
const UNREADABLE_SAY = 'Saved courses on this device could not be read, so nothing was changed.'

const listeners = new Set<() => void>()
/** Drafts this tab could not write. They stay visible here until a write succeeds. */
const unsaved = new Map<string, Draft>()

function notify(): void {
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch {
      // A listener must not stop the others.
    }
  }
}

function isAsk(value: unknown): value is Ask {
  if (!value || typeof value !== 'object') return false
  const ask = value as Ask
  return (
    typeof ask.words === 'string' &&
    (ask.who === 'me' || ask.who === 'friend' || ask.who === 'class') &&
    (ask.length === 'ten-minutes' || ask.length === 'half-hour' || ask.length === 'unit')
  )
}

function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Draft
  if (typeof draft.id !== 'string' || !draft.id) return false
  if (!isAsk(draft.ask)) return false
  if (draft.ai !== 'chatgpt' && draft.ai !== 'gemini' && draft.ai !== 'claude') return false
  if (typeof draft.createdAt !== 'number' || typeof draft.changedAt !== 'number') return false
  return true
}

function tidy(draft: Draft): Draft {
  return {
    ...draft,
    marks: draft.marks && typeof draft.marks === 'object' ? draft.marks : {},
    past: Array.isArray(draft.past) ? draft.past : [],
  }
}

/** null when the saved text is there but cannot be read. [] when there is nothing saved. */
function readDisk(): unknown[] | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(DRAFTS_STORAGE_KEY)
  } catch (err) {
    logWarn('create', 'create.drafts.unreadable', 'Saved courses could not be read on this device.', {
      error: err instanceof Error ? err.message : String(err),
    })
    return null
  }
  if (raw === null) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      if (setAside(DRAFTS_STORAGE_KEY)) return []
      logWarn('create', 'create.drafts.unreadable', 'Saved courses could not be read on this device.', {})
      return null
    }
    const skipped = parsed.filter(item => !isDraft(item)).length
    if (skipped) {
      logWarn('create', 'create.drafts.skipped', 'Some saved courses were left out because they could not be read.', { skipped })
    }
    return parsed
  } catch (err) {
    if (setAside(DRAFTS_STORAGE_KEY)) return []
    logWarn('create', 'create.drafts.unreadable', 'Saved courses could not be read on this device.', {
      error: err instanceof Error ? err.message : String(err),
    })
    return null
  }
}

function listNow(snapshot = readDisk() ?? []): Draft[] {
  const disk = snapshot.filter(isDraft).map(tidy)
  const merged = disk.map(item => unsaved.get(item.id) ?? item)
  for (const item of unsaved.values()) {
    if (!disk.some(saved => saved.id === item.id)) merged.push(item)
  }
  return merged
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function writeDisk(next: unknown[]): { ok: true } | { ok: false; say: string } {
  try {
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next))
  } catch (err) {
    const full = err instanceof DOMException ? err.name === 'QuotaExceededError' : err instanceof Error && /quota/i.test(err.name + err.message)
    logWarn('create', full ? 'create.drafts.full' : 'create.drafts.write_failed', 'A course could not be saved on this device.', {
      error: err instanceof Error ? err.message : String(err),
    })
    return { ok: false, say: full ? FULL_SAY : 'This course could not be saved on this device. Try again in a moment.' }
  }
  unsaved.clear()
  notify()
  return { ok: true }
}

function update(change: (current: Draft[]) => Draft[]): { ok: true } | { ok: false; say: string } {
  const disk = readDisk()
  if (disk === null) return { ok: false, say: UNREADABLE_SAY }
  const next: unknown[] = change(listNow(disk))
  disk.forEach((entry, index) => {
    if (!isDraft(entry)) next.splice(index, 0, entry)
  })
  return writeDisk(next)
}

function listen(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('storage', event => {
    if (event.key !== null && event.key !== DRAFTS_STORAGE_KEY) return
    logInfo('create', 'create.drafts.other_tab', 'Courses saved on this device changed in another tab.', {})
    notify()
  })
}

listen()

export const draftStore: DraftStore = {
  list() {
    return listNow()
  },

  get(id) {
    return listNow().find(draft => draft.id === id)
  },

  start(ask, ai: AiName) {
    const now = Date.now()
    const draft: Draft = {
      id: newId(),
      ask: { words: ask.words, who: ask.who, length: ask.length },
      ai,
      marks: {},
      past: [],
      createdAt: now,
      changedAt: now,
    }
    const saved = update(items => [...items, draft])
    if (!saved.ok) {
      unsaved.set(draft.id, draft)
      logWarn('create', 'create.drafts.start_failed', 'A new course could not be saved on this device. It is still open on this page.', {})
      notify()
    }
    return draft
  },

  save(draft) {
    if (!draft.id) {
      logWarn('create', 'create.drafts.missing', 'A course could not be saved because it had no name to keep.', {})
      return { ok: false, say: 'This course could not be saved. Go back and start it again.' }
    }
    const next = tidy({ ...draft, changedAt: draft.changedAt || Date.now() })
    const saved = update(items => {
      const index = items.findIndex(item => item.id === next.id)
      if (index < 0) return [...items, next]
      const copy = items.slice()
      copy[index] = next
      return copy
    })
    if (!saved.ok) {
      unsaved.set(next.id, next)
      notify()
    }
    return saved
  },

  remove(id) {
    let existing: Draft | undefined
    let index = -1
    update(items => {
      index = items.findIndex(item => item.id === id)
      existing = items[index]
      return items.filter(item => item.id !== id)
    })
    return {
      undo() {
        const draft = existing
        if (!draft) return
        const saved = update(items => {
          if (items.some(item => item.id === draft.id)) return items
          const copy = items.slice()
          copy.splice(Math.min(Math.max(index, 0), copy.length), 0, draft)
          return copy
        })
        if (!saved.ok) {
          unsaved.set(draft.id, draft)
          logWarn('create', 'create.drafts.undo_failed', 'A removed course could not be put back because this device is full.', {})
          notify()
        }
      },
    }
  },

  subscribe(listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
