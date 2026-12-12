import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_FLAG_KEY } from '../account/accountState'
import { applySyntaxBackup, finishBackupRestore, parseSyntaxBackup } from '../core/storage/deviceBackup'
import { PREFS_STORAGE_KEY } from '../settings/settingsModel'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('parseSyntaxBackup', () => {
  it('reads a version 1 map of syntax keys', () => {
    const parsed = parseSyntaxBackup(
      JSON.stringify({
        version: 1,
        exportedAt: '2026-12-11T00:00:00.000Z',
        data: { 'syntax.site.progress.v1': '{"ok":true}' },
      }),
    )
    expect(parsed?.data).toEqual({ 'syntax.site.progress.v1': '{"ok":true}' })
  })

  it('refuses a file that is not our backup', () => {
    expect(parseSyntaxBackup('not json')).toBeNull()
    expect(parseSyntaxBackup(JSON.stringify({ version: 2, data: {} }))).toBeNull()
    expect(parseSyntaxBackup(JSON.stringify({ version: 1, data: { 'other.key': 'x' } }))).toBeNull()
    expect(parseSyntaxBackup(JSON.stringify({ version: 1, data: { 'syntax.site.progress.v1': 4 } }))).toBeNull()
  })
})

describe('applySyntaxBackup', () => {
  it('replaces syntax keys and leaves other keys', () => {
    localStorage.setItem('syntax.site.progress.v1', 'old')
    localStorage.setItem('syntax.site.prefs.v1', 'gone')
    localStorage.setItem('unrelated', 'stay')

    expect(
      applySyntaxBackup({
        'syntax.site.progress.v1': 'new',
        'syntax.library.order.v1': 'name',
      }),
    ).toBe(true)

    expect(localStorage.getItem('syntax.site.progress.v1')).toBe('new')
    expect(localStorage.getItem('syntax.library.order.v1')).toBe('name')
    expect(localStorage.getItem('syntax.site.prefs.v1')).toBeNull()
    expect(localStorage.getItem('unrelated')).toBe('stay')
  })

  it('puts the old keys back when a write throws', () => {
    localStorage.setItem(PREFS_STORAGE_KEY, 'kept')
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === 'syntax.site.progress.v1') throw new Error('quota')
      return setItem.call(this, key, value)
    })

    expect(applySyntaxBackup({ 'syntax.site.progress.v1': 'new' })).toBe(false)
    expect(localStorage.getItem(PREFS_STORAGE_KEY)).toBe('kept')
    expect(localStorage.getItem('syntax.site.progress.v1')).toBeNull()
  })
})

describe('finishBackupRestore', () => {
  it('tells the open pages the device changed, and survives a reload this environment cannot do', () => {
    localStorage.setItem(DEMO_FLAG_KEY, '0')
    const seen: string[] = []
    const onCourses = () => seen.push('courses')
    window.addEventListener('syntax:site-courses-changed', onCourses)

    expect(() => finishBackupRestore(2)).not.toThrow()
    expect(seen).toEqual(['courses'])

    window.removeEventListener('syntax:site-courses-changed', onCourses)
  })
})
