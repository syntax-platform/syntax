import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { whatsNewIsDue } from '../whatsNew/whatsNewState'
import { WelcomeGate } from './WelcomeGate'

const user = vi.hoisted(() => ({ id: 'someone', createdAt: new Date() }))
vi.mock('@clerk/react', async load => ({ ...(await load<object>()), useUser: () => ({ user }) }))

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

const arrives = (createdAt: Date) => {
  user.createdAt = createdAt
  render(<WelcomeGate signIn="ready" isClerkActive />)
}

describe("What's New after signing in", () => {
  it('is not shown to a new account, also once it has a course', () => {
    arrives(new Date())
    expect(whatsNewIsDue(localStorage, true)).toBe(false)
  })

  it('is shown to an older account that has not seen it here', () => {
    arrives(new Date(Date.now() - 86_400_000))
    expect(whatsNewIsDue(localStorage, true)).toBe(true)
  })
})
