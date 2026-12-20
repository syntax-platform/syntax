import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { closeCreate, useCreateSheet } from '../create/createSheetState'
import { SiteMenu } from '../frame/SiteMenu'

const PERSON = { name: 'Ada', line: '3 Lessons Finished', avatarUrl: null } as const

function setup(overrides: Partial<Parameters<typeof SiteMenu>[0]> = {}) {
  const props = {
    colorMode: 'light' as const,
    onColorMode: vi.fn(),
    soundOn: true,
    onSound: vi.fn(),
    showSema: true,
    onShowSema: vi.fn(),
    onNavigate: vi.fn(),
    path: '/',
    ...overrides,
  }
  const view = render(<SiteMenu {...props} />)
  return { props, view }
}

async function flushFrame() {
  await act(async () => {
    await new Promise(resolve => requestAnimationFrame(() => resolve(null)))
  })
}

describe('Site menu', () => {
  it('has you first on a phone and Create as the first thing to manage, which closes the menu and opens Create, and no Create at a desk', async () => {
    const { view } = setup({ placement: 'phone', person: PERSON })
    const trigger = screen.getByTestId('site-menu-trigger')
    fireEvent.click(trigger)
    await flushFrame()
    const create = screen.getByRole('menuitem', { name: 'Create' })
    expect(screen.getAllByRole('menuitem')[0]).toBe(screen.getByTestId('site-menu-person'))
    expect(create.parentElement?.firstElementChild).toBe(create)
    const opened = renderHook(() => useCreateSheet())
    fireEvent.click(create)
    expect(opened.result.current?.from).toBe('menu')
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    act(() => closeCreate())
    opened.unmount()
    view.unmount()

    setup()
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    expect(screen.queryByTestId('menu-create')).toBeNull()
  })

  it('opens from the trigger, focuses the first item, and navigates to Your Courses', async () => {
    const { props } = setup()
    const trigger = screen.getByTestId('site-menu-trigger')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    await flushFrame()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Community' }))
    // On a desk Settings is in the profile menu, not here.
    expect(screen.queryByRole('menuitem', { name: 'Settings' })).toBeNull()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Your Courses' }))
    expect(props.onNavigate).toHaveBeenCalledWith('/settings/courses')
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
  })

  it('moves with arrow keys, wraps, and closes on Escape with focus back on the trigger', async () => {
    setup()
    const trigger = screen.getByTestId('site-menu-trigger')
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    await flushFrame()
    expect(document.activeElement).toBe(screen.getByTestId('site-menu-sema'))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Community' }))
    // Tab stays in the open menu, round and round; Shift+Tab goes back.
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByTestId('site-menu-whats-new'))
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByTestId('site-menu-sema'))
    expect(screen.getByTestId('site-menu-dropdown')).toBeTruthy()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    await flushFrame()
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('chooses the next appearance word with the arrow keys', async () => {
    const { props } = setup()
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    await flushFrame()
    const light = screen.getByRole('menuitemradio', { name: 'Light' })
    light.focus()
    fireEvent.keyDown(light, { key: 'ArrowRight' })
    expect(props.onColorMode).toHaveBeenCalledWith('dark')
    expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Dark' }))
  })

  it('changes color mode, sounds and Sema without closing', async () => {
    const { props } = setup()
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    await flushFrame()
    const dark = screen.getByRole('menuitemradio', { name: 'Dark' })
    expect(screen.getByRole('menuitemradio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(dark)
    expect(props.onColorMode).toHaveBeenCalledWith('dark')
    // A switch row is one press: it turns its setting over.
    const sound = screen.getByRole('menuitemcheckbox', { name: 'Sounds' })
    expect(sound.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(sound)
    expect(props.onSound).toHaveBeenCalledWith(false)
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Show Sema' }))
    expect(props.onShowSema).toHaveBeenCalledWith(false)
    expect(screen.getByTestId('site-menu-dropdown')).toBeTruthy()
  })

  it('returns focus to the Menu button when that button closes the menu', async () => {
    setup()
    const trigger = screen.getByTestId('site-menu-trigger')
    trigger.focus()
    fireEvent.click(trigger)
    await flushFrame()
    expect(document.activeElement).not.toBe(trigger)
    fireEvent.click(trigger)
    await flushFrame()
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('closes when the route changes or the pointer goes down outside', async () => {
    const { view, props } = setup()
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    await flushFrame()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    await flushFrame()
    view.rerender(<SiteMenu {...props} path="/library" />)
    expect(screen.queryByTestId('site-menu-dropdown')).toBeNull()
  })
})
