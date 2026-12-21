import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { syncClerkUser, resetAccountStoreForTest } from '../account'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { WelcomeGate } from '../welcome/WelcomeGate'
import { formOfStep, readFormAddress } from '../welcome/returnPath'
import { SiteApp } from '../SiteApp'

function wrap(node: React.ReactNode) {
  return <LazyMotion features={domAnimation}>{node}</LazyMotion>
}

describe('Sign-in gate', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    resetWelcomeHoldForTest()
    window.location.hash = '#/'
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    resetWelcomeHoldForTest()
  })

  it('is one calm column: the mark, one heading, no tagline, and readable without the motion library', () => {
    // No LazyMotion around it on purpose: when that file was slow or blocked, the old screen stayed empty.
    render(<WelcomeGate signIn="not-configured" channelLabel="Dev" isClerkActive={false} />)
    const screenEl = screen.getByTestId('welcome')
    expect(screenEl.querySelectorAll('h1')).toHaveLength(1)
    expect(screen.getByText('Syntax')).toBeTruthy()
    expect(screen.queryByText('Learn by doing.')).toBeNull()
    expect([...screenEl.querySelectorAll<HTMLElement>('[style]')].filter(el => el.style.opacity === '0')).toEqual([])
    expect(screen.queryByTestId('welcome-try')).toBeNull()
  })

  it('reads the addresses Clerk is given for its two pages', () => {
    expect(readFormAddress('#/sign-in')).toEqual({ form: 'sign-in', hash: '#/' })
    expect(readFormAddress('#/sign-up/continue')).toEqual({ form: 'sign-up', hash: '#/continue' })
    expect(readFormAddress('#/sign-up?redirect_url=x')).toEqual({ form: 'sign-up', hash: '#/?redirect_url=x' })
    expect(readFormAddress('#/sign-inside')).toBeNull()
    expect(formOfStep('/factor-one')).toBe('sign-in')
    expect(formOfStep('/verify-email-address')).toBe('sign-up')
    expect(formOfStep('/sso-callback')).toBeNull()
  })

  it('shows exact unavailable copy with no Sign Up or Sign In buttons when Clerk is not configured', () => {
    render(
      wrap(
        <WelcomeGate
          signIn="not-configured"
          channelLabel={null}
          isClerkActive={false}
        />,
      ),
    )

    expect(screen.getByText('Sign In Is Not Available Here')).toBeTruthy()
    expect(
      screen.getByText('This copy of Syntax cannot sign anyone in right now.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Sign Up/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Sign In/i })).toBeNull()
  })

  it('gates SiteApp when signed out even without Clerk, and opens it once signed in', () => {
    render(wrap(<SiteApp channelOverride="dev" preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    act(() => syncClerkUser({ uid: 'u1', displayName: 'Ada', provider: 'clerk' }))
    expect(screen.queryByTestId('welcome-not-available')).toBeNull()
  })
})
