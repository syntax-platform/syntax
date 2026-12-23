import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as channelMod from '../core/channel'
import {
  LABS_STORAGE_KEY,
  LABS_WARNING_KEY,
  defaultLabEnabled,
  hasCustomLabs,
  isLabEnabled,
  resetAllLabs,
  resetLabsCacheForTest,
  setLabEnabled,
} from '../core/labs'
import { LabsSection } from '../settings/tabs/LabsSection'

beforeEach(() => {
  localStorage.clear()
  resetLabsCacheForTest()
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Syntax Labs', () => {
  it('turns a feature on and off in Labs, and stores only what was changed', () => {
    render(<LabsSection />)

    // First visit shows the one-time warning gate.
    expect(screen.getByTestId('settings-labs-warning')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-labs-accept'))
    expect(localStorage.getItem(LABS_WARNING_KEY)).toBe('1')
    expect(screen.queryByTestId('settings-labs-warning')).toBeNull()

    // Turned on, only that one is stored.
    const toggle = screen.getByTestId('settings-lab-welcomeIntro')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!)).toEqual({
      _v: 2,
      overrides: { welcomeIntro: true },
    })

    // Reset Labs turns it right back off and clears storage cleanly.
    fireEvent.click(screen.getByTestId('settings-labs-reset'))
    expect(isLabEnabled('welcomeIntro')).toBe(false)
    expect(localStorage.getItem(LABS_STORAGE_KEY)).toBeNull()
  })

  it('turns rollout:beta features on by default in Beta and keeps them off on Stable', () => {
    expect(defaultLabEnabled('welcomeIntro', 'beta')).toBe(true)

    expect(defaultLabEnabled('welcomeIntro', 'stable')).toBe(false)
  })

  it('lets Beta users opt out of a Beta-default lab and back in', () => {
    vi.spyOn(channelMod, 'getChannel').mockReturnValue('beta')
    resetLabsCacheForTest()

    // Explicit opt-out on Beta writes an override and stays off.
    setLabEnabled('welcomeIntro', false)
    expect(isLabEnabled('welcomeIntro')).toBe(false)
    expect(hasCustomLabs()).toBe(true)
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!)).toEqual({
      _v: 2,
      overrides: { welcomeIntro: false },
    })

    // Switching back to Beta default removes that override; resetting restores all Beta defaults.
    setLabEnabled('welcomeIntro', true)
    expect(localStorage.getItem(LABS_STORAGE_KEY)).toBeNull()
    resetAllLabs()
    expect(isLabEnabled('welcomeIntro')).toBe(true)
    expect(hasCustomLabs()).toBe(false)
  })

  it('skips the warning gate on later visits once accepted', () => {
    localStorage.setItem(LABS_WARNING_KEY, '1')
    setLabEnabled('welcomeIntro', true)
    render(<LabsSection />)
    expect(screen.queryByTestId('settings-labs-warning')).toBeNull()
    expect(screen.getByTestId('settings-lab-welcomeIntro').getAttribute('aria-checked')).toBe('true')
  })
})
