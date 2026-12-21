import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Sparkles } from 'lucide-react'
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
import { PageTitle } from '../ui/page'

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
  it('keeps Pixel Page Banners disabled by default so PageTitle stays compact', () => {
    expect(isLabEnabled('pixelBanners')).toBe(false)
    const { container } = render(<PageTitle title="Library" icon={Sparkles} scene="library" />)
    const header = container.querySelector('.sx-page-head')!
    expect(header.getAttribute('data-scene')).toBeNull()
    expect(container.querySelector('.sx-ph-art')).toBeNull()
  })

  it('enables Pixel Page Banners live when toggled on in Labs and stores only explicit overrides', () => {
    const { container } = render(
      <>
        <PageTitle title="Library" icon={Sparkles} scene="library" />
        <LabsSection />
      </>,
    )

    // First visit shows the one-time warning gate.
    expect(screen.getByTestId('settings-labs-warning')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-labs-accept'))
    expect(localStorage.getItem(LABS_WARNING_KEY)).toBe('1')
    expect(screen.queryByTestId('settings-labs-warning')).toBeNull()

    // Toggle Pixel Page Banners ON -> stores ONLY pixelBanners without freezing untouched flags.
    const toggle = screen.getByTestId('settings-lab-pixelBanners')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!)).toEqual({
      _v: 2,
      overrides: { pixelBanners: true },
    })
    expect(container.querySelector('.sx-page-head')!.getAttribute('data-scene')).toBe('library')
    expect(container.querySelector('.sx-ph-art')).toBeTruthy()

    // Reset Labs turns it right back off and clears storage cleanly.
    fireEvent.click(screen.getByTestId('settings-labs-reset'))
    expect(isLabEnabled('pixelBanners')).toBe(false)
    expect(localStorage.getItem(LABS_STORAGE_KEY)).toBeNull()
    expect(container.querySelector('.sx-page-head')!.getAttribute('data-scene')).toBeNull()
  })

  it('turns rollout:beta features on by default in Beta and keeps them off on Stable', () => {
    expect(defaultLabEnabled('newLibrary', 'beta')).toBe(true)
    expect(defaultLabEnabled('welcomeIntro', 'beta')).toBe(true)
    expect(defaultLabEnabled('pixelBanners', 'beta')).toBe(false)

    expect(defaultLabEnabled('newLibrary', 'stable')).toBe(false)
    expect(defaultLabEnabled('welcomeIntro', 'stable')).toBe(false)
    expect(defaultLabEnabled('pixelBanners', 'stable')).toBe(false)
  })

  it('lets Beta users opt out of a Beta-default lab and unsticks legacy v1 storage blobs', () => {
    vi.spyOn(channelMod, 'getChannel').mockReturnValue('beta')
    resetLabsCacheForTest()

    // Legacy v1 blob saved when someone previously toggled pixelBanners (all other labs serialized as false):
    // pixelBanners opt-in is preserved, while Beta-default labs are NOT frozen off.
    localStorage.setItem(
      LABS_STORAGE_KEY,
      JSON.stringify({ pixelBanners: true, newLibrary: false, welcomeIntro: false }),
    )
    resetLabsCacheForTest()
    expect(isLabEnabled('pixelBanners')).toBe(true)
    expect(isLabEnabled('newLibrary')).toBe(true)
    expect(isLabEnabled('welcomeIntro')).toBe(true)

    // Explicit opt-out on Beta writes a v2 override and stays off.
    setLabEnabled('newLibrary', false)
    expect(isLabEnabled('newLibrary')).toBe(false)
    expect(hasCustomLabs()).toBe(true)
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!)).toEqual({
      _v: 2,
      overrides: { pixelBanners: true, newLibrary: false },
    })

    // Switching back to Beta default removes that override; resetting restores all Beta defaults.
    setLabEnabled('newLibrary', true)
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!)).toEqual({
      _v: 2,
      overrides: { pixelBanners: true },
    })
    resetAllLabs()
    expect(isLabEnabled('newLibrary')).toBe(true)
    expect(isLabEnabled('pixelBanners')).toBe(false)
    expect(hasCustomLabs()).toBe(false)
  })

  it('skips the warning gate on later visits once accepted', () => {
    localStorage.setItem(LABS_WARNING_KEY, '1')
    setLabEnabled('pixelBanners', true)
    render(<LabsSection />)
    expect(screen.queryByTestId('settings-labs-warning')).toBeNull()
    expect(screen.getByTestId('settings-lab-pixelBanners').getAttribute('aria-checked')).toBe('true')
  })
})
