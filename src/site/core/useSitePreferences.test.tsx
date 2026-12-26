import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CLOUD_SYNC_APPLIED_EVENT, CLOUD_SYNC_DIRTY_EVENT } from './sync/syncState'
import { localPreferences } from './sync/accountSync'
import { useSitePreferences } from './useSitePreferences'
import { loadSitePrefs, writeSoundPreference } from '../settings/settingsModel'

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
    expect(result.current.hasEverHadCourse).toBe(false)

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
    expect(result.current.prefs.questionLeft).toBe(true)
    act(() => {
      result.current.patchPrefs({ questionLeft: false })
    })
    expect(loadSitePrefs().questionLeft).toBe(false)
    expect(localPreferences().prefs.questionLeft).toBe(false)
  })

  it('reloads preferences when cloud sync applies', () => {
    const { result } = renderHook(() => useSitePreferences(1))
    expect(result.current.hasEverHadCourse).toBe(true)
    expect(result.current.soundOn).toBe(true)

    writeSoundPreference(false)
    act(() => {
      window.dispatchEvent(new CustomEvent(CLOUD_SYNC_APPLIED_EVENT))
    })
    expect(result.current.soundOn).toBe(false)
  })
})
