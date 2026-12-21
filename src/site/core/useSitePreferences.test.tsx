import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CLOUD_SYNC_APPLIED_EVENT, CLOUD_SYNC_DIRTY_EVENT } from './sync/syncState'
import { useSitePreferences } from './useSitePreferences'
import { writeSoundPreference } from '../settings/settingsModel'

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
