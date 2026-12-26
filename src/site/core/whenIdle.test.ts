import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { movesFor, whenIdle } from './whenIdle'

// One clock for them all: what was touched in one test is long ago in the next.
beforeAll(() => void vi.useFakeTimers())
afterAll(() => void vi.useRealTimers())
beforeEach(() => {
  vi.stubGlobal('requestIdleCallback', (run: () => void) => window.setTimeout(run, 1))
  vi.advanceTimersByTime(2000)
})
afterEach(() => {
  vi.runAllTimers()
  vi.unstubAllGlobals()
})

it('does one thing at a time, in order, and leaves out what was called off', () => {
  const done: string[] = []
  whenIdle(() => done.push('first'))
  const off = whenIdle(() => done.push('second'))
  whenIdle(() => done.push('third'))
  off()
  vi.advanceTimersToNextTimer()
  expect(done).toEqual(['first'])
  vi.advanceTimersToNextTimer()
  expect(done).toEqual(['first', 'third'])
})

it('keeps to the turns', () => {
  const done: string[] = []
  whenIdle(() => done.push('sounds'), 'last')
  whenIdle(() => done.push('pages'))
  whenIdle(() => done.push('Home'), 'first')
  whenIdle(() => done.push('more pages'))
  vi.advanceTimersByTime(10)
  expect(done).toEqual(['Home', 'pages', 'more pages', 'sounds'])
})

it('stays out of the way of a press and of a page on its way in', () => {
  const run = vi.fn()
  whenIdle(run)
  window.dispatchEvent(new Event('pointerdown'))
  vi.advanceTimersByTime(400)
  expect(run).not.toHaveBeenCalled()
  document.documentElement.dataset.travel = 'sheet'
  vi.advanceTimersByTime(1000)
  expect(run).not.toHaveBeenCalled()
  delete document.documentElement.dataset.travel
  vi.advanceTimersByTime(200)
  expect(run).toHaveBeenCalledOnce()
})

it('waits until what moves by itself has moved', () => {
  const run = vi.fn()
  whenIdle(run)
  movesFor(420)
  vi.advanceTimersByTime(400)
  expect(run).not.toHaveBeenCalled()
  vi.advanceTimersByTime(100)
  expect(run).toHaveBeenCalledOnce()
})

it('is done in the end, also under someone who never stops', () => {
  const run = vi.fn()
  whenIdle(run)
  for (let ms = 0; ms < 8200; ms += 100) {
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(100)
  }
  expect(run).toHaveBeenCalledOnce()
})

it('goes on after something that failed', () => {
  const asked: Array<() => void> = []
  vi.stubGlobal('requestIdleCallback', (run: () => void) => asked.push(run))
  const run = vi.fn()
  whenIdle(() => { throw new Error('broken') })
  whenIdle(run)
  expect(asked.shift()).toThrow('broken')
  asked.shift()!()
  expect(run).toHaveBeenCalledOnce()
})
