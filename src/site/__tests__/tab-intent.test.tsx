import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTabIntent } from '../frame/tabIntent'

function setup(path: string) {
  const onNavigate = vi.fn()
  const view = renderHook(
    ({ current }) => useTabIntent(current, onNavigate),
    { initialProps: { current: path } },
  )
  return { onNavigate, ...view }
}

describe('tab intent', () => {
  it('follows browser Back onto the page that is actually showing', () => {
    const { result, rerender, onNavigate } = setup('/course/sample-patterns-in-sound')

    act(() => {
      result.current.go('/')
    })
    expect(result.current.pendingPath).toBe('/')
    expect(onNavigate).toHaveBeenCalledWith('/')

    rerender({ current: '/' })
    expect(result.current.pendingPath).toBeNull()

    rerender({ current: '/course/sample-patterns-in-sound' })
    expect(result.current.pendingPath).toBeNull()
  })

  it('asks the router again when the same tab is pressed before the route moves', () => {
    const { result, onNavigate } = setup('/course/sample-patterns-in-sound')

    act(() => {
      result.current.go('/')
    })
    act(() => {
      result.current.go('/')
    })

    expect(onNavigate).toHaveBeenCalledTimes(2)
    expect(result.current.pendingPath).toBe('/')
  })
})
