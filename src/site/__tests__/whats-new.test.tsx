import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CHANGES } from '../whatsNew/changes'
import { OPEN_AFTER_MS, WhatsNew } from '../whatsNew/WhatsNew'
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
    // The latest update alone, until every update is asked for.
    expect(screen.getAllByTestId('whats-new-update')).toHaveLength(1)
    fireEvent.click(screen.getByTestId('whats-new-all'))
    expect(screen.getAllByTestId('whats-new-update')).toHaveLength(CHANGES.length)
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
})
