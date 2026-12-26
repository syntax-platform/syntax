import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NextPlace } from './NextPlace'

let quiet: Array<() => void> = []
let answer: () => void = () => {}
vi.mock('../core/whenIdle', () => ({
  whenIdle: (job: () => void) => {
    quiet.push(job)
    return () => { quiet = quiet.filter(other => other !== job) }
  },
}))
vi.mock('../frame/routePreload', () => ({ pageFiles: () => new Promise<void>(resolve => { answer = resolve }) }))

const quietMoment = () => act(async () => quiet.splice(0).forEach(job => job()))

beforeEach(() => { quiet = [] })
afterEach(cleanup)

it('says a place is ready in a quiet moment, not when its files happen to arrive', async () => {
  const onReady = vi.fn()
  render(<NextPlace path="/community" onReady={onReady} />)
  await quietMoment()
  await act(async () => answer())
  expect(onReady).not.toHaveBeenCalled()
  await quietMoment()
  expect(onReady).toHaveBeenCalledOnce()
})

it('says nothing about a place once it is about another', async () => {
  const onReady = vi.fn()
  const { rerender } = render(<NextPlace path="/community" onReady={onReady} />)
  await quietMoment()
  await act(async () => answer())
  rerender(<NextPlace path="/settings" onReady={onReady} />)
  await quietMoment()
  expect(onReady).not.toHaveBeenCalled()
})
