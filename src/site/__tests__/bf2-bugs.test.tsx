import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { SiteApp } from './site-app-warm'
import { installSiteExtension } from '../courses'
import { LibraryStrip } from '../library/LibraryStrip'
import { resetPartsRegistry } from '../slots/registry'
import { TARGETS } from '../slots/targets'
import { ConfirmDialog, lockBodyScroll } from '../ui/dialog'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('BF2 B6: shared accessible ConfirmDialog (focus trap, inert, Escape, restore focus)', () => {
  it('registers ui.dialog@1 in TARGETS', () => {
    expect(TARGETS['ui.dialog@1']).toBeDefined()
    expect(TARGETS['ui.dialog@1'].screen).toBe('ui')
    expect(TARGETS['ui.dialog@1'].kind).toBe('part')
  })

  it('traps Tab and Shift+Tab inside the dialog, sets background inert, and restores focus on Escape', () => {
    const onConfirm = vi.fn()
    let isOpen = false
    const onCancel = vi.fn(() => {
      isOpen = false
    })

    const { rerender, container } = render(
      <div>
        <button type="button" data-testid="outside-trigger">
          Open dialog
        </button>
        <button type="button" data-testid="outside-after">
          Outside control
        </button>
        <ConfirmDialog
          open={isOpen}
          title="Reset all settings?"
          body="This returns settings to defaults."
          confirmLabel="Reset All Settings"
          onConfirm={onConfirm}
          onCancel={onCancel}
          testId="test-confirm"
        />
      </div>,
    )

    const trigger = screen.getByTestId('outside-trigger')
    trigger.focus()
    expect(document.activeElement).toBe(trigger)

    isOpen = true
    rerender(
      <div>
        <button type="button" data-testid="outside-trigger">
          Open dialog
        </button>
        <button type="button" data-testid="outside-after">
          Outside control
        </button>
        <ConfirmDialog
          open={isOpen}
          title="Reset all settings?"
          body="This returns settings to defaults."
          confirmLabel="Reset All Settings"
          onConfirm={onConfirm}
          onCancel={onCancel}
          testId="test-confirm"
        />
      </div>,
    )

    const dialog = screen.getByTestId('test-confirm')
    const cancelBtn = screen.getByTestId('test-confirm-cancel')
    const confirmBtn = screen.getByTestId('test-confirm-confirm')
    const closeBtn = within(dialog).getByRole('button', { name: 'Close' })

    // Initial focus lands on Cancel
    expect(document.activeElement).toBe(cancelBtn)

    // Background sibling container is marked inert and aria-hidden
    expect(container.hasAttribute('inert')).toBe(true)
    expect(container.getAttribute('aria-hidden')).toBe('true')

    // Forward Tab from last focusable (Confirm) wraps back to first focusable (Close)
    confirmBtn.focus()
    fireEvent.keyDown(confirmBtn, { key: 'Tab' })
    expect(document.activeElement).toBe(closeBtn)

    // Shift+Tab from first focusable (Close) wraps back to last focusable (Confirm)
    fireEvent.keyDown(closeBtn, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(confirmBtn)

    // Escape closes the dialog
    fireEvent.keyDown(confirmBtn, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)

    rerender(
      <div>
        <button type="button" data-testid="outside-trigger">
          Open dialog
        </button>
        <button type="button" data-testid="outside-after">
          Outside control
        </button>
        <ConfirmDialog
          open={false}
          title="Reset all settings?"
          body="This returns settings to defaults."
          confirmLabel="Reset All Settings"
          onConfirm={onConfirm}
          onCancel={onCancel}
          testId="test-confirm"
        />
      </div>,
    )

    expect(container.hasAttribute('inert')).toBe(false)
    expect(container.getAttribute('aria-hidden')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
})

describe('BF2 B14: iOS-safe body scroll lock', () => {
  it('locks body with position:fixed, blocks single-touch backdrop scroll, and restores scroll position', () => {
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    Object.defineProperty(window, 'scrollX', { value: 0, configurable: true })
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const unlock = lockBodyScroll()
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-640px')
    expect(document.body.style.overflow).toBe('hidden')
    expect(document.documentElement.style.overflow).toBe('hidden')

    const touchEvent = new Event('touchmove', { cancelable: true })
    Object.defineProperty(touchEvent, 'touches', { value: [{ clientY: 120 }] })
    document.dispatchEvent(touchEvent)
    expect(touchEvent.defaultPrevented).toBe(true)

    // Multi-touch pinch zoom stays allowed for accessibility
    const pinchEvent = new Event('touchmove', { cancelable: true })
    Object.defineProperty(pinchEvent, 'touches', { value: [{ clientY: 120 }, { clientY: 220 }] })
    document.dispatchEvent(pinchEvent)
    expect(pinchEvent.defaultPrevented).toBe(false)

    unlock()
    expect(document.body.style.position).toBe('')
    expect(document.body.style.top).toBe('')
    expect(document.documentElement.style.overflow).toBe('')
    expect(scrollToSpy).toHaveBeenCalledWith(0, 640)
  })
})

describe('BF2 B18: turned-off extension visual state and Off label', () => {
  it('renders a persistent Off label when an extension is turned off and removes it when turned on', () => {
    installSiteExtension({
      id: 'small-machines',
      kind: 'course',
      name: 'Small Machines',
      subject: 'Physics',
      author: 'Syntax',
      quietLine: 'Interactive physics course.',
    })

    const loc = memoryLocation({ path: '/settings/courses' })
    syncClerkUser({ uid: 'u-bf2', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.queryByTestId('extension-off-label-small-machines')).toBeNull()

    fireEvent.click(screen.getByTestId('extension-open-small-machines'))
    fireEvent.click(screen.getByTestId('extension-toggle-small-machines'))
    expect(screen.getByTestId('extension-open-small-machines-value').textContent).toBe('Off')
    expect(screen.getByTestId('extension-off-label-small-machines').textContent).toBe('Off')

    fireEvent.click(screen.getByTestId('extension-toggle-small-machines'))
    expect(screen.queryByTestId('extension-off-label-small-machines')).toBeNull()
    resetAccountStoreForTest()
  })
})

describe('BF2 B22: Library Show strip never dims the active filter', () => {
  it('keeps the active filter un-dimmed even when the strip overflows', () => {
    const states = ['all', 'in-progress', 'not-started', 'finished'] as const
    render(<LibraryStrip states={states} activeState="finished" onSelect={vi.fn()} />)

    const strip = screen.getByTestId('library-strip')
    const scroller = screen.getByTestId('library-strip-scroll')
    Object.defineProperty(scroller, 'scrollWidth', { value: 420, configurable: true })
    Object.defineProperty(scroller, 'clientWidth', { value: 300, configurable: true })
    Object.defineProperty(scroller, 'scrollLeft', { value: 0, configurable: true })
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      right: 300,
      top: 0,
      bottom: 44,
      width: 300,
      height: 44,
      x: 0,
      y: 0,
      toJSON: () => {},
    })

    const finishedBtn = within(strip).getByRole('tab', { name: 'Finished' })
    vi.spyOn(finishedBtn, 'getBoundingClientRect').mockReturnValue({
      left: 290,
      right: 380,
      top: 0,
      bottom: 44,
      width: 90,
      height: 44,
      x: 290,
      y: 0,
      toJSON: () => {},
    })

    fireEvent.scroll(scroller)
    expect(finishedBtn.getAttribute('data-dimmed')).toBeNull()
  })
})
