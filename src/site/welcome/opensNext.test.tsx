import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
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
    expect(screen.getByText('Free. Orbits and Gravity opens next.')).toBeTruthy()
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
})
