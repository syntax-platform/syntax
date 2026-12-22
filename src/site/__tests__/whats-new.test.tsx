import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CHANGES } from '../whatsNew/changes'
import { OPEN_AFTER_MS, WhatsNew } from '../whatsNew/WhatsNew'
import { UpdateParts } from '../whatsNew/Update'
import { WhatsNewPage } from '../whatsNew/WhatsNewPage'
import { openWhatsNew, resetWhatsNewForTest, WHATS_NEW_SEEN_KEY, whatsNewIsDue } from '../whatsNew/whatsNewState'

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  cleanup()
  resetWhatsNewForTest()
})

describe("What's New", () => {
  it('is due once per update, only for someone who was here before', () => {
    expect(whatsNewIsDue(localStorage, false)).toBe(false)
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(CHANGES[0]!.id)
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'an-older-update')
    expect(whatsNewIsDue(localStorage, false)).toBe(true)
    localStorage.clear()
    expect(whatsNewIsDue(localStorage, true)).toBe(true)
  })

  it('opens by itself after an update, closes with Escape, and stays closed after', () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'an-older-update')
    vi.useFakeTimers()
    const { unmount } = render(<WhatsNew mayOpenNow />)
    expect(screen.queryByTestId('whats-new')).toBeNull()
    act(() => vi.advanceTimersByTime(OPEN_AFTER_MS))
    vi.useRealTimers()
    expect(screen.getByTestId('whats-new').textContent).toContain(CHANGES[0]!.parts[0]!.points[0]!.lead)
    // The latest update alone; every update is one press away on the What's New page.
    expect(screen.getAllByTestId('whats-new-update')).toHaveLength(1)
    expect(screen.getByTestId('whats-new-all').getAttribute('href')).toBe('/whats-new')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('whats-new')).toBeNull()
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(CHANGES[0]!.id)
    unmount()
    vi.useFakeTimers()
    render(<WhatsNew mayOpenNow />)
    act(() => vi.advanceTimersByTime(OPEN_AFTER_MS))
    vi.useRealTimers()
    expect(screen.queryByTestId('whats-new')).toBeNull()
  })

  it('never opens by itself where it may not, and opens again on request', () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'an-older-update')
    vi.useFakeTimers()
    render(<WhatsNew mayOpenNow={false} />)
    act(() => vi.advanceTimersByTime(OPEN_AFTER_MS))
    vi.useRealTimers()
    expect(screen.queryByTestId('whats-new')).toBeNull()
    act(() => openWhatsNew('menu'))
    expect(screen.getByTestId('whats-new')).toBeTruthy()
  })

  it('waits until the Welcome Intro overlay finishes before opening', async () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, 'an-older-update')
    const overlay = document.createElement('div')
    overlay.setAttribute('role', 'dialog')
    overlay.setAttribute('aria-label', 'Welcome to Syntax')
    document.body.appendChild(overlay)

    vi.useFakeTimers()
    render(<WhatsNew mayOpenNow />)
    act(() => vi.advanceTimersByTime(OPEN_AFTER_MS * 2))
    expect(screen.queryByTestId('whats-new')).toBeNull()

    await act(async () => {
      overlay.remove()
      await Promise.resolve()
    })
    act(() => vi.advanceTimersByTime(OPEN_AFTER_MS))
    vi.useRealTimers()
    expect(screen.getByTestId('whats-new')).toBeTruthy()
  })

  it('shows every version on Beta, with Beta updates marked Beta', () => {
    render(<WhatsNewPage channel="beta" />)
    const versions = screen.getAllByTestId('whats-new-page-version').map(el => el.textContent)
    expect(versions).toContain('v0.1')
    expect(versions).toContain('v0.0')
    expect(screen.getAllByTestId('whats-new-beta-badge').length).toBeGreaterThan(0)
    expect(screen.queryByTestId('whats-new-show-beta')).toBeNull()
  })

  it('hides Beta updates on Stable by default and reveals them when clicking Show Beta', () => {
    const onTryBeta = vi.fn()
    render(<WhatsNewPage channel="stable" onTryBeta={onTryBeta} />)

    expect(screen.queryByTestId('whats-new-beta-group')).toBeNull()
    const toggle = screen.getByTestId('whats-new-show-beta')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.textContent).toContain('Show Beta')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('whats-new-beta-group')).toBeTruthy()
    expect(screen.getAllByTestId('whats-new-beta-badge').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByTestId('whats-new-try-beta'))
    expect(onTryBeta).toHaveBeenCalledTimes(1)
    expect(onTryBeta.mock.calls[0]?.[0]).toContain('?channel=beta')
  })

  it('credits a change to its authors in plain words, each linking to GitHub', () => {
    render(
      <UpdateParts
        change={{ id: 'x', date: '2026-12-21', parts: [{ title: 'Library', points: [{ lead: 'Shelves.', text: 'Sort by subject.', authors: ['ada', 'lin'] }] }] }}
      />,
    )
    const line = screen.getByText('Shelves.').closest('li')!
    expect(line.textContent).toBe('Shelves. Sort by subject. by @ada, @lin')
    expect(screen.getByText('@lin').getAttribute('href')).toBe('https://github.com/lin')
  })
})
