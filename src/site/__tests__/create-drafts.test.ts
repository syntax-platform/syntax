import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DRAFTS_STORAGE_KEY, draftStore } from '../create/drafts'
import type { Ask, Draft } from '../create/contract'

const ask: Ask = { words: 'slope of a line', who: 'me', length: 'ten-minutes' }

function clearDrafts(): void {
  localStorage.removeItem(DRAFTS_STORAGE_KEY)
  for (const draft of [...draftStore.list()]) draftStore.remove(draft.id)
  localStorage.removeItem(DRAFTS_STORAGE_KEY)
}

beforeEach(() => {
  clearDrafts()
})

describe('saved courses', () => {
  it('keeps a course after it is written, so a reload can read it', () => {
    const draft = draftStore.start(ask, 'chatgpt')
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!) as Draft[]
    expect(parsed.some(item => item.id === draft.id && item.ask.words === ask.words)).toBe(true)
    expect(draftStore.get(draft.id)?.ai).toBe('chatgpt')
    const saved = draftStore.save({ ...draft, libraryId: 'library-1', changedAt: draft.changedAt + 1 })
    expect(saved.ok).toBe(true)
    expect(draftStore.get(draft.id)?.libraryId).toBe('library-1')
  })

  it('puts a removed course back', () => {
    const draft = draftStore.start(ask, 'gemini')
    const removed = draftStore.remove(draft.id)
    expect(draftStore.get(draft.id)).toBeUndefined()
    removed.undo()
    expect(draftStore.get(draft.id)?.ask.words).toBe(ask.words)
  })

  it('hears another tab and shows what that tab saved', () => {
    const draft = draftStore.start(ask, 'claude')
    const parsed = JSON.parse(localStorage.getItem(DRAFTS_STORAGE_KEY)!) as Draft[]
    const other: Draft = {
      ...parsed[0]!,
      id: 'from-the-other-tab',
      ask: { words: 'baking bread', who: 'friend', length: 'half-hour' },
      ai: 'gemini',
      createdAt: 2,
      changedAt: 3,
    }
    const next = [...parsed, other]
    let heard = 0
    const stop = draftStore.subscribe(() => {
      heard += 1
    })
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new StorageEvent('storage', { key: DRAFTS_STORAGE_KEY }))
    expect(heard).toBe(1)
    expect(draftStore.get('from-the-other-tab')?.ask.words).toBe('baking bread')
    expect(draftStore.get(draft.id)).toBeTruthy()
    stop()
  })

  it('says so when the device is full, and keeps the course on this page', () => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function setItem(key: string, value: string) {
      if (key === DRAFTS_STORAGE_KEY) throw new DOMException('quota', 'QuotaExceededError')
      return original.call(this, key, value)
    }
    try {
      const draft = draftStore.start(ask, 'chatgpt')
      expect(draftStore.get(draft.id)?.ask.words).toBe(ask.words)
      const saved = draftStore.save({ ...draft, changedAt: draft.changedAt + 5 })
      expect(saved.ok).toBe(false)
      if (!saved.ok) expect(saved.say).toMatch(/full/i)
    } finally {
      Storage.prototype.setItem = original
    }
  })

  it('does not replace saved courses it cannot read', () => {
    localStorage.setItem(DRAFTS_STORAGE_KEY, '{')
    const saved = draftStore.save({
      id: 'fresh',
      ask,
      ai: 'chatgpt',
      marks: {},
      past: [],
      createdAt: 1,
      changedAt: 1,
    })
    expect(saved.ok).toBe(false)
    if (!saved.ok) expect(saved.say.length).toBeGreaterThan(10)
    expect(localStorage.getItem(DRAFTS_STORAGE_KEY)).toBe('{')
  })

  it('skips a saved course that is missing its words', () => {
    localStorage.setItem(
      DRAFTS_STORAGE_KEY,
      JSON.stringify([
        { id: 'ok', ask, ai: 'chatgpt', marks: {}, past: [], createdAt: 1, changedAt: 2 },
        { id: 'bad', ai: 'chatgpt' },
      ]),
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(draftStore.list().map(item => item.id)).toEqual(['ok'])
    warn.mockRestore()
  })
})
