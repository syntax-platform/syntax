import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDLE_AFTER_MS, isIdle, useIdleClock } from '../ai/presence'
import type { AiConnection } from '../ai/types'

const claude = (lastCallAt: number | null): AiConnection => ({ id: 'c', name: 'Claude', allowedAt: 0, lastUsedAt: null, connected: true, connectedSince: 0, lastCallAt })

function Line({ list }: { list: AiConnection[] }) {
  const now = useIdleClock(list)
  return <span data-testid="line">{list.every(item => isIdle(item, now)) ? 'Idle' : 'Connected'}</span>
}

describe('Idle presence', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('turns Idle on time with no message, and back the moment a newer call arrives', () => {
    const start = Date.now()
    const { rerender } = render(<Line list={[claude(start)]} />)
    expect(screen.getByTestId('line').textContent).toBe('Connected')
    act(() => void vi.advanceTimersByTime(IDLE_AFTER_MS - 1000))
    expect(screen.getByTestId('line').textContent).toBe('Connected')
    act(() => void vi.advanceTimersByTime(2000))
    expect(screen.getByTestId('line').textContent).toBe('Idle')
    rerender(<Line list={[claude(Date.now())]} />)
    expect(screen.getByTestId('line').textContent).toBe('Connected')
  })

  it('never says Idle before the first call is known, or when not connected', () => {
    expect(isIdle(claude(null), Date.now())).toBe(false)
    expect(isIdle({ ...claude(0), connected: false }, IDLE_AFTER_MS * 2)).toBe(false)
  })
})
