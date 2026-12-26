// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSprings } from './springs'

const wait = (ms: number) => act(() => new Promise<void>(done => { setTimeout(done, ms) }))

it('keeps a held handle where the finger is, however far apart two steps are, and the picture on its step', async () => {
  const { result } = renderHook(() => useSprings({ x: 0 }))
  act(() => result.current.hold({ x: 0 }, { x: 3.9 }, false))
  expect(result.current).toMatchObject({ drawn: { x: 0 }, hand: { x: 3.9 } })
  // Halfway the picture goes over, and the handle does not wait for it.
  act(() => result.current.hold({ x: 8 }, { x: 4.1 }, true))
  expect(result.current.hand).toEqual({ x: 4.1 })
  act(() => result.current.hold({ x: 8 }, { x: 5 }, false))
  expect(result.current.hand).toEqual({ x: 5 })
  await wait(200)
  expect(result.current).toMatchObject({ drawn: { x: 8 }, hand: { x: 5 } })
})

it('brings the handle and the picture together on the step when it is let go', async () => {
  const { result } = renderHook(() => useSprings({ x: 0 }))
  act(() => result.current.hold({ x: 8 }, { x: 5 }, true))
  act(() => result.current.land({ x: 8 }))
  await wait(250)
  expect(result.current).toMatchObject({ drawn: { x: 8 }, hand: {} })
})
