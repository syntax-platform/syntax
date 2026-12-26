// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSprings } from './springs'

const wait = (ms: number) => act(() => new Promise<void>(done => { setTimeout(done, ms) }))

it('keeps a held handle on its step, and snaps it over to the next one together with the picture', async () => {
  const { result } = renderHook(() => useSprings({ x: 0 }))
  act(() => result.current.hold({ x: 0 }, { x: 1.2 }, false))
  expect(result.current).toMatchObject({ drawn: { x: 0 }, lean: { x: 1.2 } })
  act(() => result.current.hold({ x: 8 }, { x: -1.2 }, true))
  await wait(200)
  expect(result.current).toMatchObject({ drawn: { x: 8 }, lean: { x: -1.2 } })
})

it('lets it go exactly on the step', async () => {
  const { result } = renderHook(() => useSprings({ x: 0 }))
  act(() => result.current.hold({ x: 8 }, { x: -1.2 }, true))
  act(() => result.current.land({ x: 8 }))
  await wait(250)
  expect(result.current).toMatchObject({ drawn: { x: 8 }, lean: {} })
})
