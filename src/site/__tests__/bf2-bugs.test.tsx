import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { SiteApp } from './site-app-warm'
import { installSiteExtension } from '../courses'
import { resetPartsRegistry } from '../slots/registry'
import { TARGETS } from '../slots/targets'
import { ConfirmDialog } from '../ui/dialog'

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

  it('traps Tab and Shift+Tab inside the dialog, sets background inert, and restores focus on Escape', async () => {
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

    // Background sibling container is marked inert
    expect(container.hasAttribute('inert')).toBe(true)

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
    await waitFor(() => expect(document.activeElement).toBe(trigger))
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

