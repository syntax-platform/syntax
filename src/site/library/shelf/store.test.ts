import { afterEach, describe, expect, it, vi } from 'vitest'
import * as log from '../../core/log'
import { emptyShelf } from './model'
import { SHELF_EVENT, SHELF_KEY, readDeviceShelf, saveShelf } from './store'

afterEach(() => {
  localStorage.clear()
  // Forget the kept copy, as a change from another tab would.
  window.dispatchEvent(new CustomEvent('syntax:demo-changed'))
  readDeviceShelf()
  vi.restoreAllMocks()
})

describe('the shelf on this device', () => {
  it('starts empty, and gives the same object until something is saved', () => {
    const first = readDeviceShelf()
    expect(first.shelf).toEqual(emptyShelf())
    expect(readDeviceShelf()).toBe(first)
    const pinned = { ...emptyShelf(), pins: [{ id: 'math-9', at: 5 }] }
    const heard = vi.fn()
    window.addEventListener(SHELF_EVENT, heard)
    expect(saveShelf(pinned)).toBe(true)
    window.removeEventListener(SHELF_EVENT, heard)
    expect(heard).toHaveBeenCalledOnce()
    expect(readDeviceShelf()).not.toBe(first)
    expect(readDeviceShelf().shelf.pins).toEqual([{ id: 'math-9', at: 5 }])
  })

  it('puts aside what it cannot read, says so in the log, and starts again', () => {
    const warn = vi.spyOn(log, 'logWarn')
    localStorage.setItem(SHELF_KEY, '{"v":1,"classes":"not a list"}')
    window.dispatchEvent(new CustomEvent('syntax:demo-changed'))
    expect(readDeviceShelf().shelf).toEqual(emptyShelf())
    expect(localStorage.getItem(SHELF_KEY)).toBeNull()
    expect(localStorage.getItem(`${SHELF_KEY}.unreadable`)).toContain('not a list')
    expect(warn).toHaveBeenCalledWith('library', 'library.store_unreadable', expect.any(String), { key: SHELF_KEY })
  })

  it('says when the browser will not save', () => {
    const warn = vi.spyOn(log, 'logWarn')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(saveShelf(emptyShelf())).toBe(false)
    expect(warn).toHaveBeenCalledWith('library', 'library.store_full', expect.any(String), { key: SHELF_KEY, reason: 'QuotaExceededError' })
  })
})
