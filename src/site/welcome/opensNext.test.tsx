import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FormShape } from './ClerkForm'
import { forgetWhatOpensNext, nameWhatOpensNext } from './opensNext'
import { clearReturnRoute, keepArrivalRoute } from './returnPath'

const arriveOn = (route: string) => act(() => {
  keepArrivalRoute(`#${route}`)
  nameWhatOpensNext()
})

describe('signing up from a shared link', () => {
  afterEach(() => act(() => {
    clearReturnRoute()
    forgetWhatOpensNext()
  }))

  it('names the course that opens next, on either form', () => {
    arriveOn('/course/sample-orbits-and-gravity/lesson/2?x=1')
    const up = render(<FormShape form="sign-up" />)
    expect(screen.getByText('Make a free account to open Orbits and Gravity.')).toBeTruthy()
    up.unmount()
    render(<FormShape form="sign-in" />)
    expect(screen.getByText('Sign in to open Orbits and Gravity.')).toBeTruthy()
  })

  it('names nothing it does not know', () => {
    render(<FormShape form="sign-up" />)
    for (const route of ['/course/not-a-course', '/library']) {
      arriveOn(route)
      expect(screen.queryByText(/opens next/)).toBeNull()
    }
  })

  it('knows the course in the very first picture, before the address has been kept', async () => {
    window.history.replaceState(null, '', '/course/sample-orbits-and-gravity')
    vi.resetModules()
    const { useOpensNext } = await import('./opensNext')
    const seen: (string | null)[] = []
    renderHook(() => seen.push(useOpensNext()))
    expect(seen).toEqual(['Orbits and Gravity'])
    window.history.replaceState(null, '', '/')
  })
})
