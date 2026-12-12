// Courses being made, kept on this device. MSG replaces this file. The export name stays `draftStore`.
import { logWarn } from '../../core/log'
import type { AiName, Ask, Draft, DraftStore } from '../contract'

const KEY = 'syntax.create.drafts.v1'
const FULL = 'This device is full, so this could not be saved. Free some space and try again.'

let drafts: Draft[] = load()
const listeners = new Set<() => void>()

function load(): Draft[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isDraft)
  } catch (err) {
    logWarn('create', 'create.drafts_unreadable', 'Saved courses could not be read on this device.', {
      error: err instanceof Error ? err.message : String(err),
    })
    return []
  }
}

function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Partial<Draft>
  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    Boolean(record.ask) &&
    typeof record.ask?.words === 'string' &&
    (record.ai === 'chatgpt' || record.ai === 'gemini' || record.ai === 'claude') &&
    typeof record.createdAt === 'number' &&
    typeof record.changedAt === 'number' &&
    Boolean(record.marks) &&
    Array.isArray(record.past)
  )
}

function emit(): void {
  for (const listener of listeners) listener()
}

function persist(): { ok: true } | { ok: false; say: string } {
  if (typeof localStorage === 'undefined') return { ok: true }
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts))
    return { ok: true }
  } catch (err) {
    logWarn('create', 'create.storage_full', FULL, {
      error: err instanceof Error ? err.message : String(err),
    })
    return { ok: false, say: FULL }
  }
}

function newId(): string {
  const time = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 8)
  return `d${time}${rand}`
}

function upsert(draft: Draft): { ok: true } | { ok: false; say: string } {
  const previous = drafts
  const next = { ...draft, changedAt: Date.now() }
  const index = drafts.findIndex(item => item.id === next.id)
  drafts = index === -1 ? [next, ...drafts] : drafts.map(item => (item.id === next.id ? next : item))
  const saved = persist()
  if (!saved.ok) {
    drafts = previous
    return saved
  }
  emit()
  return saved
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key !== KEY) return
    drafts = load()
    emit()
  })
}

export const draftStore: DraftStore = {
  list() {
    return [...drafts].sort((a, b) => b.changedAt - a.changedAt || b.createdAt - a.createdAt)
  },
  get(id) {
    return drafts.find(draft => draft.id === id)
  },
  start(ask: Ask, ai: AiName) {
    const now = Date.now()
    const draft: Draft = {
      id: newId(),
      ask,
      ai,
      marks: {},
      past: [],
      createdAt: now,
      changedAt: now,
    }
    upsert(draft)
    return draftStore.get(draft.id) ?? draft
  },
  save(draft) {
    return upsert(draft)
  },
  remove(id) {
    const previous = drafts
    const removed = drafts.find(draft => draft.id === id)
    drafts = drafts.filter(draft => draft.id !== id)
    const saved = persist()
    if (!saved.ok) {
      drafts = previous
      return { undo() {} }
    }
    emit()
    return {
      undo() {
        if (!removed || drafts.some(draft => draft.id === removed.id)) return
        drafts = [removed, ...drafts]
        if (!persist().ok) drafts = drafts.filter(draft => draft.id !== removed.id)
        emit()
      },
    }
  },
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

export function resetCreateDraftsForTest(): void {
  drafts = []
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // The in-memory list is already empty.
    }
  }
  emit()
}
