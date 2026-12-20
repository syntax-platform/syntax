// A pointer passing over Home's Sema must not flip its face between two moods and two looks; resting on it still makes
// Sema curious and follow the pointer (E1).
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOVER_IN_MS, HOVER_OUT_MS, HomeSema } from '../home/HomeSema'
import { SEMA_ON } from '../semaSwitch'

afterEach(() => vi.useRealTimers())

describe.skipIf(!SEMA_ON)('Home Sema hover', () => {
  it('ignores a pass over Sema and follows only once the pointer rests on it', () => {
    vi.useFakeTimers()
    const { getByTestId, container } = render(<HomeSema />)
    const wrap = getByTestId('home-sema')
    const following = () => (container.querySelector('.sx-pixel-sema') as HTMLElement).dataset.semaFollowing
    act(() => { vi.advanceTimersByTime(100) })
    expect(following()).toBe('false')

    // a quick pass: in and out well inside the hold time
    fireEvent.pointerEnter(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_IN_MS / 2) })
    fireEvent.pointerLeave(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_OUT_MS + 50) })
    expect(following()).toBe('false')

    // resting on Sema: it follows, and keeps following through a brief slip off
    fireEvent.pointerEnter(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_IN_MS + 20) })
    expect(following()).toBe('true')
    fireEvent.pointerLeave(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_OUT_MS / 2) })
    fireEvent.pointerEnter(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_IN_MS + 20) })
    expect(following()).toBe('true')
    fireEvent.pointerLeave(wrap, { pointerType: 'mouse' })
    act(() => { vi.advanceTimersByTime(HOVER_OUT_MS + 20) })
    expect(following()).toBe('false')
  })
})
