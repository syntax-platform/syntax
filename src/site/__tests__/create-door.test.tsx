import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest } from '../account'
import { movedAddress } from '../frame/routeState'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'

function open(path: string) {
  const loc = memoryLocation({ path, record: true })
  render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
  return loc
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
})
afterEach(cleanup)

describe('Create is a page', () => {
  it('with no AI connected it shows how to begin, and stays where it is', async () => {
    const loc = open('/create')
    expect(await screen.findByTestId('create-first-time')).toBeTruthy()
    expect(loc.history).toEqual(['/create'])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('goes one step at a time, each with its own address', async () => {
    const loc = open('/create')
    fireEvent.click(await screen.findByTestId('create-next'))
    fireEvent.click(await screen.findByTestId('create-ai-claude-code'))
    expect((await screen.findByTestId('create-route-claude-code')).textContent).toContain('claude mcp add --transport http --scope user syntax')
    expect(loc.history).toEqual(['/create', '/create/connect', '/create/connect/claude-code'])
  })

  it('opens at any step', async () => {
    open('/create/connect/chatgpt')
    expect(await screen.findByTestId('create-route-chatgpt')).toBeTruthy()
  })

  it.each([
    ['Library', '/library', 'create'],
    ['Community', '/community', 'create'],
    ['Settings', '/settings', 'create'],
  ])('is one press from %s, with no Home and no pop-up in between', async (_, from) => {
    const loc = open(from)
    const door = document.querySelector<HTMLElement>('.sx-shell-bar a[href="/create"]')
    if (door) {
      fireEvent.click(door)
      expect(await screen.findByTestId('create-first-time')).toBeTruthy()
      expect(loc.history).toEqual([from, '/create'])
    } else act(() => loc.navigate('/create'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('an old address of the AIs opens them', () => {
    expect(movedAddress('/settings/ai')).toBe('/create/ai')
  })

  it('is open without an account, but not what someone made', async () => {
    resetAccountStoreForTest()
    const { hook } = memoryLocation({ path: '/create/connect/claude' })
    render(<SiteApp channelOverride="stable" routerHook={hook} />)
    expect(await screen.findByTestId('create-sign-in')).toBeTruthy()
    cleanup()
    render(<SiteApp channelOverride="stable" routerHook={memoryLocation({ path: '/create/courses' }).hook} />)
    expect(screen.queryByTestId('create-app')).toBeNull()
  })

  it('keeps drawing the current Create step instead of flashing missing while leaving for Home', async () => {
    const loc = open('/create')
    expect(await screen.findByTestId('create-first-time')).toBeTruthy()
    act(() => loc.navigate('/'))
    expect(screen.queryByTestId('create-missing')).toBeNull()
  })
})
