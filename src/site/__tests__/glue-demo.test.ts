import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DEMO_FLAG_KEY, isDemoActive, leaveDemo, setAccountChannel, startDemo } from '../account/accountState'

beforeEach(() => setAccountChannel('dev'))
afterEach(() => {
  vi.restoreAllMocks()
  leaveDemo('test')
  localStorage.clear()
  setAccountChannel(null)
})

it.each(['syntax.lesson.loop.v1', 'syntax.site.library-left.v1', 'syntax.create.drafts.v1', 'syntax-flow-added:abc'])('isolates %s in both directions', key => {
  localStorage.setItem(key, 'mine')
  expect(startDemo('test').ok).toBe(true)
  expect(localStorage.getItem(key)).toBeNull()
  localStorage.setItem(key, 'demo')
  expect(leaveDemo('test')).toBe(true)
  expect(localStorage.getItem(key)).toBe('mine')
})

it('restores work when the last step of entering demo fails', () => {
  localStorage.setItem('syntax.site.progress.v1', 'mine')
  const set = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === DEMO_FLAG_KEY) throw Error('full')
    set.call(this, key, value)
  })
  expect(startDemo('test').ok).toBe(false)
  expect(localStorage.getItem('syntax.site.progress.v1')).toBe('mine')
})

it('keeps a failed restore isolated and retryable', () => {
  const key = 'syntax.site.progress.v1'
  localStorage.setItem(key, 'mine')
  startDemo('test')
  localStorage.setItem(key, 'demo')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw Error('full') })
  expect(leaveDemo('test')).toBe(false)
  expect(isDemoActive()).toBe(true)
  expect(leaveDemo('test')).toBe(true)
  expect(localStorage.getItem(key)).toBe('mine')
})
