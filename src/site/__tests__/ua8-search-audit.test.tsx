import { createRef, useRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetSiteExtensionsForTest } from '../courses'
import { SiteApp } from './site-app-warm'
import { clearRecentSearches } from '../search/searchData'
import { resetPartsRegistry } from '../slots/registry'
import { CourseCard } from '../ui/card'
import { MenuPanel, MenuRadioItem } from '../ui/menu'
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  clearRecentSearches()
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('UA8 shared CourseCard and MenuPanel fixes', () => {
  it('CourseCard forwards ref, applies ariaLabel, and passes HTML attributes through', () => {
    const ref = createRef<HTMLElement>()
    render(
      <CourseCard
        ref={ref}
        course={{
          id: 'course-1',
          name: 'Curves in Motion',
          hue: 'blue',
          art: 'arc',
          completedLessons: 1,
          totalLessons: 4,
          hasOpenedLesson: true,
        }}
        href="#/course/course-1"
        ariaLabel="Curves in Motion, 1 of 4 lessons"
        data-course-id="course-1"
        tabIndex={0}
        testId="ua8-card"
      />,
    )

    const card = screen.getByTestId('ua8-card')
    expect(ref.current).toBe(card)
    expect(card.getAttribute('aria-label')).toBe('Curves in Motion, 1 of 4 lessons')
    expect(card.getAttribute('data-course-id')).toBe('course-1')
    expect(card.getAttribute('tabindex')).toBe('0')
  })

  it('MenuPanel moves keyboard focus into the menu when opened and keeps Tab inside', () => {
    function TestMenu({ initialFocus = 'first' as 'first' | 'last' }) {
      const [open, setOpen] = useState(false)
      const triggerRef = useRef<HTMLButtonElement>(null)
      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            data-testid="menu-trigger"
            onClick={() => setOpen(true)}
          >
            Open menu
          </button>
          <MenuPanel
            open={open}
            onClose={() => setOpen(false)}
            anchorRef={triggerRef}
            ariaLabel="Test menu"
            initialFocus={initialFocus}
            testId="menu-panel"
          >
            <MenuRadioItem checked={true} onSelect={() => setOpen(false)} testId="item-1">
              First option
            </MenuRadioItem>
            <MenuRadioItem checked={false} onSelect={() => setOpen(false)} testId="item-2">
              Second option
            </MenuRadioItem>
          </MenuPanel>
        </div>
      )
    }

    render(<TestMenu initialFocus="first" />)
    fireEvent.click(screen.getByTestId('menu-trigger'))
    expect(screen.getByTestId('menu-panel')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByTestId('item-1'))

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByTestId('item-2'))
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByTestId('item-1'))
    expect(screen.getByTestId('menu-panel')).toBeTruthy()

    cleanup()
    render(<TestMenu initialFocus="last" />)
    fireEvent.click(screen.getByTestId('menu-trigger'))
    expect(document.activeElement).toBe(screen.getByTestId('item-2'))
  })
})

describe('UA8 Search icon consistency and shared ui/state integration', () => {
  it('keeps the Search magnifier at 18px and strokeWidth 2 when expanding on phone (C46)', () => {
    mockMatchMedia({ phone: true })
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const phoneBar = screen.getByTestId('phone-top-bar')
    const trigger = within(phoneBar).getByTestId('phone-search-trigger')
    const closedSvg = trigger.querySelector('svg')
    expect(closedSvg?.getAttribute('width')).toBe('18')
    expect(closedSvg?.getAttribute('stroke-width')).toBe('2')

    fireEvent.click(trigger)
    const openSvg = phoneBar.querySelector('.sx-site-search-icon')
    expect(openSvg?.getAttribute('width')).toBe('18')
    expect(openSvg?.getAttribute('stroke-width')).toBe('2')
  })

  it('uses 16px, 2-stroke glyphs for Search setting actions (C48)', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const input = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'dark' } })

    const settingIcon = deskBar.querySelector('.sx-search-setting-icon svg')
    expect(settingIcon?.getAttribute('width')).toBe('16')
    expect(settingIcon?.getAttribute('stroke-width')).toBe('2')
  })

  it('uses shared StateBlock for no-results and catalog-error states and LoadingBlock for loading (C15, C54, C66)', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const input = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'zzzzmissingquery' } })

    const nothing = within(deskBar).getByTestId('search-nothing-found')
    expect(nothing.classList.contains('sx-state')).toBe(true)
    expect(nothing.querySelector('.sx-state-title')?.textContent).toContain('zzzzmissingquery')

    cleanup()

    const { hook: loadingHook } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={loadingHook}
        catalogStatusOverride="loading"
        samplesOverride={true}
      />,
    )
    const deskBarLoading = screen.getByTestId('desktop-bar')
    const inputLoading = deskBarLoading.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(inputLoading)
    fireEvent.change(inputLoading, { target: { value: 'curves' } })

    const skeleton = within(deskBarLoading).getByTestId('search-catalog-loading')
    expect(skeleton.querySelectorAll('.sx-loading-block').length).toBeGreaterThan(0)

    cleanup()

    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { hook: errorHook } = memoryLocation({ path: '/' })
    render(
      <SiteApp
        channelOverride="dev"
        routerHook={errorHook}
        catalogStatusOverride="failed"
        samplesOverride={true}
      />,
    )
    const deskBarErr = screen.getByTestId('desktop-bar')
    const inputErr = deskBarErr.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(inputErr)
    fireEvent.change(inputErr, { target: { value: 'zzzzmissingquery' } })

    const errBlock = within(deskBarErr).getByTestId('search-catalog-error')
    expect(errBlock.classList.contains('sx-state')).toBe(true)
    expect(errBlock.getAttribute('role')).toBe('alert')
  })
})
