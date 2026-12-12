import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { whenCalm } from '../core/whenCalm'

describe('whenCalm', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'requestIdleCallback',
      (cb: (deadline: { timeRemaining(): number }) => void) =>
        window.setTimeout(() => cb({ timeRemaining: () => 50 }), 0),
    )
    vi.stubGlobal('cancelIdleCallback', (id: number) => {
      window.clearTimeout(id)
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('runs soon when nobody is interacting', () => {
    const run = vi.fn()
    whenCalm(run)
    vi.advanceTimersByTime(300)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('waits while the page is being scrolled, then runs once it is quiet', () => {
    const run = vi.fn()
    whenCalm(run, { quietMs: 600 })
    for (let i = 0; i < 10; i++) {
      window.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(100)
    }
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('runs after maxWaitMs even if input never stops', () => {
    const run = vi.fn()
    whenCalm(run, { quietMs: 600, maxWaitMs: 2000 })
    for (let i = 0; i < 40; i++) {
      window.dispatchEvent(new Event('wheel'))
      vi.advanceTimersByTime(100)
    }
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('does nothing once cancelled', () => {
    const run = vi.fn()
    const cancel = whenCalm(run)
    cancel()
    vi.advanceTimersByTime(5000)
    expect(run).not.toHaveBeenCalled()
  })
})