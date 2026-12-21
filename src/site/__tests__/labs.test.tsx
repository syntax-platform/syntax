import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Sparkles } from 'lucide-react'
import {
  LABS_STORAGE_KEY,
  LABS_WARNING_KEY,
  isLabEnabled,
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

  it('enables Pixel Page Banners live when toggled on in Labs', () => {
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

    // Toggle Pixel Page Banners ON -> PageTitle immediately switches to pixel scene banner.
    const toggle = screen.getByTestId('settings-lab-pixelBanners')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(JSON.parse(localStorage.getItem(LABS_STORAGE_KEY)!).pixelBanners).toBe(true)
    expect(container.querySelector('.sx-page-head')!.getAttribute('data-scene')).toBe('library')
    expect(container.querySelector('.sx-ph-art')).toBeTruthy()

    // Reset Labs turns it right back off.
    fireEvent.click(screen.getByTestId('settings-labs-reset'))
    expect(isLabEnabled('pixelBanners')).toBe(false)
    expect(container.querySelector('.sx-page-head')!.getAttribute('data-scene')).toBeNull()
  })

  it('skips the warning gate on later visits once accepted', () => {
    localStorage.setItem(LABS_WARNING_KEY, '1')
    setLabEnabled('pixelBanners', true)
    render(<LabsSection />)
    expect(screen.queryByTestId('settings-labs-warning')).toBeNull()
    expect(screen.getByTestId('settings-lab-pixelBanners').getAttribute('aria-checked')).toBe('true')
  })
})
