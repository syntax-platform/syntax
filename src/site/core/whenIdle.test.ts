import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { drawAhead, movesFor, whenIdle } from './whenIdle'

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

it('lets one thing through at a time under someone who never stops', () => {
  const done: string[] = []
  for (const name of ['first', 'second', 'third']) whenIdle(() => done.push(name))
  const goOn = (ms: number) => {
    for (let at = 0; at < ms; at += 100) {
      window.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(100)
    }
  }
  goOn(8200)
  expect(done).toEqual(['first'])
  goOn(8200)
  expect(done).toEqual(['first', 'second'])
  vi.advanceTimersByTime(1000)
  expect(done).toEqual(['first', 'second', 'third'])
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

it('makes nothing ahead before all is quiet, however long that takes, and lets the rest go by', () => {
  const done: string[] = []
  whenIdle(() => done.push('lesson'), 'ahead')
  whenIdle(() => done.push('page'))
  for (let ms = 0; ms < 20_000; ms += 1000) {
    window.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(1000)
  }
  expect(done).toEqual(['page'])
  vi.advanceTimersByTime(600)
  expect(done).toEqual(['page', 'lesson'])
})

it('does not keep what came later waiting for the quiet that something else needs', () => {
  const run = vi.fn()
  window.dispatchEvent(new Event('pointerdown'))
  whenIdle(() => {}, 'ahead')
  whenIdle(run)
  vi.advanceTimersByTime(600)
  expect(run).toHaveBeenCalledOnce()
})

it("takes the browser's own Back for a press, which touches nothing on the page", () => {
  const run = vi.fn()
  window.dispatchEvent(new Event('popstate'))
  whenIdle(run, 'ahead')
  vi.advanceTimersByTime(1400)
  expect(run).not.toHaveBeenCalled()
  vi.advanceTimersByTime(200)
  expect(run).toHaveBeenCalledOnce()
})

it('calls off what is being drawn when a hand comes down, and begins again once all is quiet', () => {
  const done: string[] = []
  const there = drawAhead(() => done.push('draw'), () => done.push('undo'))
  vi.advanceTimersByTime(10)
  expect(done).toEqual(['draw'])
  window.dispatchEvent(new Event('pointerdown'))
  expect(done).toEqual(['draw', 'undo'])
  window.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(1400)
  expect(done).toEqual(['draw', 'undo'])
  vi.advanceTimersByTime(200)
  expect(done).toEqual(['draw', 'undo', 'draw'])
  there()
  window.dispatchEvent(new Event('pointerdown'))
  vi.advanceTimersByTime(3000)
  expect(done).toEqual(['draw', 'undo', 'draw'])
})

it('tries something out only once all the rest has been done for a while', () => {
  const done: string[] = []
  whenIdle(() => done.push('page tried'), 'tried')
  whenIdle(() => {
    done.push('page')
    window.setTimeout(() => whenIdle(() => done.push('next page')), 1000)
  })
  vi.advanceTimersByTime(2400)
  expect(done).toEqual(['page', 'next page'])
  vi.advanceTimersByTime(300)
  expect(done).toEqual(['page', 'next page', 'page tried'])
})

it('tries nothing out within seconds of a touch', () => {
  const run = vi.fn()
  window.dispatchEvent(new Event('pointerdown'))
  whenIdle(run, 'tried')
  vi.advanceTimersByTime(2900)
  expect(run).not.toHaveBeenCalled()
  vi.advanceTimersByTime(200)
  expect(run).toHaveBeenCalledOnce()
})

it('says how much of the quiet moment is left, and that none is once something is touched', () => {
  vi.stubGlobal('requestIdleCallback', (run: IdleRequestCallback) => window.setTimeout(() => run({ didTimeout: false, timeRemaining: () => 12 }), 1))
  const left: number[] = []
  whenIdle(spare => {
    left.push(spare())
    window.dispatchEvent(new Event('pointerdown'))
    left.push(spare())
  })
  vi.advanceTimersByTime(10)
  expect(left).toEqual([12, 0])
})
