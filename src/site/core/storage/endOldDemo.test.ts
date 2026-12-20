import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { endOldDemo } from './endOldDemo'

const FLAG = 'syntax.demo.active.v1'
const COPY = 'syntax.demo.device-backup.v1'
const PROGRESS = 'syntax.site.progress.v1'

function insideTheDemo(keys: Record<string, unknown>, copy = JSON.stringify({ version: 1, savedAt: 1, keys })) {
  localStorage.setItem(FLAG, '1')
  localStorage.setItem(COPY, copy)
  localStorage.setItem(PROGRESS, 'made up')
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('a browser left inside the old demo account', () => {
  it('gets its own work back, and loses the made-up work', () => {
    insideTheDemo({ [PROGRESS]: 'mine', 'syntax.library.order.v1': null })
    localStorage.setItem('syntax.library.order.v1', 'made up')
    localStorage.setItem('syntax-flow-added:made-up', '1')
    localStorage.setItem('syntax.site.prefs.v1', 'prefs')
    endOldDemo()
    expect(localStorage.getItem(PROGRESS)).toBe('mine')
    expect(localStorage.getItem('syntax.library.order.v1')).toBeNull()
    expect(localStorage.getItem('syntax-flow-added:made-up')).toBeNull()
    expect(localStorage.getItem('syntax.site.prefs.v1')).toBe('prefs')
    expect(localStorage.getItem(FLAG)).toBeNull()
    expect(localStorage.getItem(COPY)).toBeNull()
  })

  it('leaves alone a key an older copy did not know', () => {
    insideTheDemo({ [PROGRESS]: 'mine' })
    localStorage.setItem('syntax.create.drafts.v1', 'a draft')
    endOldDemo()
    expect(localStorage.getItem('syntax.create.drafts.v1')).toBe('a draft')
  })

  it.each(['{not json', JSON.stringify({ version: 1, keys: { 'syntax.nothing.v1': 'x' } })])('keeps a copy it cannot read: %s', copy => {
    insideTheDemo({}, copy)
    endOldDemo()
    expect(localStorage.getItem(PROGRESS)).toBeNull()
    expect(localStorage.getItem(COPY)).toBe(copy)
    expect(localStorage.getItem(FLAG)).toBeNull()
  })

  it('tries again next time when storage fails half way', () => {
    insideTheDemo({ [PROGRESS]: 'mine' })
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    endOldDemo()
    spy.mockRestore()
    expect(localStorage.getItem(FLAG)).toBe('1')
    endOldDemo()
    expect(localStorage.getItem(PROGRESS)).toBe('mine')
  })

  it('does nothing in any other browser', () => {
    localStorage.setItem(PROGRESS, 'mine')
    endOldDemo()
    expect(localStorage.getItem(PROGRESS)).toBe('mine')
  })
})
