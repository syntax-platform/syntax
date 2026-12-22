import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { MenuItem, MenuPanel } from '../ui/menu'
import { Sheet } from '../ui/sheet'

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
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Pop-up focus return and Escape order', () => {
  it('closes only the menu on Escape when a menu is open inside a sheet', () => {
    const onSheetClose = vi.fn()
    const onMenuClose = vi.fn()
    function Harness() {
      const [menuOpen, setMenuOpen] = useState(true)
      const btn = useRef<HTMLButtonElement>(null)
      return (
        <Sheet open title="Settings" onClose={onSheetClose}>
          <button ref={btn} type="button">Options</button>
          <MenuPanel
            open={menuOpen}
            ariaLabel="Options"
            anchorRef={btn}
            onClose={() => {
              setMenuOpen(false)
              onMenuClose()
            }}
          >
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
          </MenuPanel>
        </Sheet>
      )
    }
    render(<Harness />)
    act(() => { vi.runAllTimers() })

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onMenuClose).toHaveBeenCalledTimes(1)
    expect(onSheetClose).not.toHaveBeenCalled()

    // Even immediately after the menu begins its exit animation, the next Escape closes the sheet.
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onSheetClose).toHaveBeenCalledTimes(1)
  })

  it('does not yank focus back when closing a sheet after focus moved elsewhere (e.g. Cmd+K Search)', () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" data-testid="trigger" onClick={() => setOpen(true)}>Menu</button>
          <input type="search" data-testid="search" />
          <Sheet open={open} title="Menu" onClose={() => setOpen(false)}>
            <button type="button" data-testid="inside">Action</button>
          </Sheet>
        </>
      )
    }
    render(<Harness />)
    const trigger = screen.getByTestId('trigger')
    const search = screen.getByTestId('search')
    trigger.focus()
    fireEvent.click(trigger)
    act(() => { vi.runAllTimers() })

    // Simulate Cmd+K closing the sheet and moving focus to Search in the same turn.
    search.focus()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    act(() => { vi.runAllTimers() })
    expect(document.activeElement).toBe(search)
  })

  it('returns focus to the trigger when closing a menu with Escape while focus is inside it', () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      const btn = useRef<HTMLButtonElement>(null)
      return (
        <>
          <button ref={btn} type="button" data-testid="trigger" onClick={() => setOpen(true)}>Open</button>
          <MenuPanel open={open} ariaLabel="Actions" anchorRef={btn} onClose={() => setOpen(false)}>
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
          </MenuPanel>
        </>
      )
    }
    render(<Harness />)
    const trigger = screen.getByTestId('trigger')
    trigger.focus()
    fireEvent.click(trigger)
    act(() => { vi.runAllTimers() })

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(document.activeElement).toBe(trigger)
  })

  it('does not yank focus back when closing a menu while focus is on another control', () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      const btn = useRef<HTMLButtonElement>(null)
      return (
        <>
          <button ref={btn} type="button" data-testid="trigger" onClick={() => setOpen(true)}>Open</button>
          <input type="search" data-testid="search" />
          <MenuPanel open={open} ariaLabel="Actions" anchorRef={btn} onClose={() => setOpen(false)}>
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
          </MenuPanel>
        </>
      )
    }
    render(<Harness />)
    const trigger = screen.getByTestId('trigger')
    const search = screen.getByTestId('search')
    trigger.focus()
    fireEvent.click(trigger)
    act(() => { vi.runAllTimers() })

    search.focus()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(document.activeElement).toBe(search)
  })
})
