import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CLOUD_SYNC_APPLIED_EVENT, CLOUD_SYNC_DIRTY_EVENT } from './sync/syncState'
import { localPreferences } from './sync/accountSync'
import { useSitePreferences } from './useSitePreferences'
import { loadSitePrefs, PREFS_STORAGE_KEY, writeSoundPreference } from '../settings/settingsModel'
import { readHasEverHadCourse } from '../welcome/hadCourse'

describe('useSitePreferences', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('updates sound and prefs, marks cloud sync dirty, and resets cleanly', () => {
    let dirtyCount = 0
    const onDirty = () => {
      dirtyCount += 1
    }
    window.addEventListener(CLOUD_SYNC_DIRTY_EVENT, onDirty)

    const { result } = renderHook(() => useSitePreferences(0))
    expect(result.current.soundOn).toBe(true)
    expect(readHasEverHadCourse()).toBe(false)

    act(() => {
      result.current.updateSound(false)
      result.current.patchPrefs({ logoClickTarget: 'library' })
    })
    expect(result.current.soundOn).toBe(false)
    expect(result.current.prefs.logoClickTarget).toBe('library')
    expect(dirtyCount).toBeGreaterThanOrEqual(2)

    act(() => {
      result.current.resetAllSettings()
    })
    expect(result.current.soundOn).toBe(true)
    expect(result.current.prefs.logoClickTarget).toBe('home')

    window.removeEventListener(CLOUD_SYNC_DIRTY_EVENT, onDirty)
  })

  it('starts with the question on the left, and what is chosen is kept and travels with the account', () => {
    const { result } = renderHook(() => useSitePreferences(0))
    expect(result.current.prefs.questionSide).toBe('left')
    act(() => {
      result.current.patchPrefs({ questionSide: 'right' })
    })
    expect(loadSitePrefs().questionSide).toBe('right')
    expect(localPreferences().prefs.questionSide).toBe('right')
  })

  it('reads the switch it was before: off is on top', () => {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ questionLeft: false }))
    expect(loadSitePrefs().questionSide).toBe('top')
  })

  it('reloads preferences when cloud sync applies', () => {
    const { result } = renderHook(() => useSitePreferences(1))
    expect(readHasEverHadCourse()).toBe(true)
    expect(result.current.soundOn).toBe(true)

    writeSoundPreference(false)
    act(() => {
      window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT))
    })
    expect(result.current.soundOn).toBe(false)
  })
})
