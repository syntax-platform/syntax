import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CHANGES, latestStoryForChannel, oneForEachVersion, type Change } from '../whatsNew/changes'
import { OPEN_AFTER_MS, WhatsNew } from '../whatsNew/WhatsNew'
import { UpdateParts } from '../whatsNew/Update'
import { WhatsNewPage } from '../whatsNew/WhatsNewPage'
import { openWhatsNew, resetWhatsNewForTest, WHATS_NEW_SEEN_KEY, whatsNewIsDue } from '../whatsNew/whatsNewState'

const STORY = latestStoryForChannel('beta')!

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
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(STORY.id)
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
    expect(screen.getByTestId('whats-new').textContent).toContain(STORY.parts[0]!.points[0]!.lead)
    // The latest update alone; every update is one press away on the What's New page.
    expect(screen.getAllByTestId('whats-new-update')).toHaveLength(1)
    expect(screen.getByTestId('whats-new-all').getAttribute('href')).toBe('/whats-new')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('whats-new')).toBeNull()
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(STORY.id)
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

  it('shows every version with the newest one open, and says what is only on Beta', () => {
    const onTryBeta = vi.fn()
    render(<WhatsNewPage channel="stable" onTryBeta={onTryBeta} />)
    const rows = screen.getAllByTestId('whats-new-page-update')
    expect(rows).toHaveLength(CHANGES.length)
    expect(rows.map(row => row.querySelector('details')!.open)).toEqual(rows.map((_, i) => i === 0))
    fireEvent.click(screen.getAllByTestId('whats-new-try-beta')[0]!)
    expect(onTryBeta.mock.calls[0]?.[0]).toContain('?channel=beta')
  })

  it('has one entry for each version: the written one, or what its release notes said', () => {
    const release = (version: string, lead: string, channel?: 'beta'): Change => ({ id: `release-${version}`, version, date: '2026-12-24', ...(channel && { channel }), parts: [{ title: 'Highlights', points: [{ lead, text: '.' }] }] })
    const written: Change = { id: 'v0.3.0', version: 'v0.3.0', date: '2026-12-25', name: 'Written', parts: [] }
    const betas = [release('v0.4.0-beta.20261224.3', 'Second.', 'beta'), release('v0.4.0-beta.20261224.2', 'First.', 'beta'), release('v0.3.0-beta.20261224.1', 'Told already.', 'beta'), release('v0.2.9', 'Older.')]
    const list = oneForEachVersion(betas, [written])
    expect(list.map(change => [change.version, change.channel])).toEqual([['v0.3.0', 'beta'], ['v0.4.0', 'beta'], ['v0.2.9', undefined]])
    expect(list[1]!.parts[0]!.points.map(point => point.lead)).toEqual(['Second.', 'First.'])
    // Once the version is on Stable, its written entry is there for everybody.
    expect(oneForEachVersion([release('v0.3.0', 'Notes.')], [written])).toEqual([written])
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
