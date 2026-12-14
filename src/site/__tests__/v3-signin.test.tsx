import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { resetAccountStateForTest } from '../account/accountState'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { WelcomeGate } from '../welcome/WelcomeGate'
import { SiteApp } from '../SiteApp'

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

  it('shows full-screen CRT sign-in with rewriting tagline and no speech bubbles or Try One', () => {
    render(
      wrap(
        <WelcomeGate
          signIn="not-configured"
          demoAvailable={true}
          channelLabel="Dev"
          isClerkActive={false}
        />,
      ),
    )

    expect(screen.getByTestId('welcome-crt-stage')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Learn by doing.' })).toBeTruthy()
    expect(screen.getByTestId('welcome-tagline')).toBeTruthy()
    expect(screen.queryByTestId('welcome-bubble')).toBeNull()
    expect(screen.queryByTestId('welcome-try')).toBeNull()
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

  it('gates SiteApp when signed out even without Clerk and enters demo via Dev States panel', () => {
    render(wrap(<SiteApp channelOverride="dev" preloadLibraryOnIdle={false} />))

    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('welcome-demo')).toBeNull()
    fireEvent.click(screen.getByTestId('dev-states-trigger'))
    fireEvent.click(screen.getByTestId('dev-state-home-with-lessons'))
    expect(screen.queryByTestId('welcome-not-available')).toBeNull()
  })
})
