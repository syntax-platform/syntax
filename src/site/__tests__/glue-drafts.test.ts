import { afterEach, expect, it, vi } from 'vitest'
import { DRAFTS_STORAGE_KEY, draftStore } from '../create/drafts'

const ask = { words: 'Rain', who: 'me', length: 'ten-minutes' } as const
afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

it('preserves unfamiliar drafts alongside an edited one', () => {
  const draft = draftStore.start(ask, 'claude')
  const future = { id: 'future', version: 2, notes: ['keep'] }
  localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify([future, draft]))
  draftStore.save({ ...draft, ai: 'gemini' })
  expect(JSON.parse(localStorage.getItem(DRAFTS_STORAGE_KEY)!)).toContainEqual(future)
})

it('uses the same checked snapshot for a whole edit', () => {
  const first = draftStore.start(ask, 'claude')
  const other = draftStore.start(ask, 'gemini')
  const get = Storage.prototype.getItem
  let reads = 0
  const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
    if (key === DRAFTS_STORAGE_KEY && ++reads === 2) throw Error('blocked')
    return get.call(this, key)
  })
  draftStore.save({ ...first, ai: 'chatgpt' })
  spy.mockRestore()
  expect(draftStore.get(other.id)).toEqual(other)
})
