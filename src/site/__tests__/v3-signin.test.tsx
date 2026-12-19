import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { resetAccountStateForTest } from '../account/accountState'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { WelcomeGate } from '../welcome/WelcomeGate'
import { formOfStep, readFormAddress } from '../welcome/returnPath'
import { SiteApp } from '../SiteApp'
import { switchDevState } from './dev-states-util'

function wrap(node: React.ReactNode) {
  return <LazyMotion features={domAnimation}>{node}</LazyMotion>
}

describe('Syntax v3 Section 3: Sign-in gate', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStateForTest()
    resetWelcomeHoldForTest()
    window.location.hash = '#/'
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStateForTest()
    resetWelcomeHoldForTest()
  })

  it('is one calm column: the mark, one heading, no tagline, and readable without the motion library', () => {
    // No LazyMotion around it on purpose: when that file was slow or blocked, the old screen stayed empty.
    render(<WelcomeGate signIn="not-configured" demoAvailable={true} channelLabel="Dev" isClerkActive={false} />)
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

  it('shows exact unavailable copy with no Open the Demo, Sign Up, or Sign In buttons when Clerk is not configured', () => {
    render(
      wrap(
        <WelcomeGate
          signIn="not-configured"
          demoAvailable={false}
          channelLabel={null}
          isClerkActive={false}
        />,
      ),
    )

    expect(screen.getByText('Sign In Is Not Available Here')).toBeTruthy()
    expect(
      screen.getByText('This copy of Syntax cannot sign anyone in right now.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Open the Demo' })).toBeNull()
    expect(screen.queryByTestId('welcome-demo')).toBeNull()
    expect(screen.queryByRole('button', { name: /Sign Up/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Sign In/i })).toBeNull()
  })

  it('gates SiteApp when signed out even without Clerk and enters demo via Dev States panel', async () => {
    render(wrap(<SiteApp channelOverride="dev" preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('welcome-demo')).toBeNull()
    await switchDevState('home-with-lessons')
    expect(screen.queryByTestId('welcome-not-available')).toBeNull()
  })
})
