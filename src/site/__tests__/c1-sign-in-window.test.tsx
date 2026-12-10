import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest, setAccountChannel } from '../account/accountState'
import { SignInWindow } from '../account/SignInWindow'
import {
  closeSignInWindow,
  finishSignInWindowClose,
  getSignInWindowState,
  openSignInWindow,
  recoverSignInHistory,
  resetSignInWindowForTest,
  setSignInWindowTab,
} from '../account/signInWindowStore'
import { useCrtPresence } from '../account/windowMotion'
import { clearLogEntries, getLogEntries } from '../log'
import { SiteApp } from '../SiteApp'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 1024px'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function events(): string[] {
  return getLogEntries().map(entry => entry.event)
}

function setAddress(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

/** jsdom fires hashchange for a hash assignment, as Clerk's hash router does. */
function clerkStep(hash: string) {
  act(() => {
    window.location.hash = hash
  })
  return waitFor(() => expect(window.location.hash).toBe(hash))
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  clearLogEntries()
  resetSignInWindowForTest()
  resetAccountStoreForTest()
  resetAccountStateForTest()
  setAccountChannel('stable')
  setAddress('#/profile')
})

afterEach(() => {
  cleanup()
  resetSignInWindowForTest()
  if (isDemoActive()) leaveDemo('test')
  resetAccountStoreForTest()
  resetAccountStateForTest()
  vi.restoreAllMocks()
})

describe('The Sign In window lends the address to Clerk and gives it back', () => {
  it('opens on its own entry at "#/", freezing the page route it came from', () => {
    openSignInWindow('sign-in', 'test')
    const state = getSignInWindowState()
    expect(state.open).toBe(true)
    expect(state.frozenRoute).toBe('/profile')
    expect(window.location.hash).toBe('#/')
    expect(window.history.state).toEqual({ sxSignIn: { from: '#/profile', n: 0 } })
    expect(events()).toContain('auth.sign_in_window_opened')
  })

  it("tags each of Clerk's steps, and closing goes back over all of them to the page", async () => {
    openSignInWindow('sign-in', 'test')
    await clerkStep('#/factor-one')
    await waitFor(() => expect(window.history.state).toEqual({ sxSignIn: { from: '#/profile', n: 1 } }))
    closeSignInWindow('test')
    expect(getSignInWindowState().frozenRoute).toBe('/profile')
    act(() => finishSignInWindowClose())
    await waitFor(() => expect(getSignInWindowState().frozenRoute).toBeNull())
    expect(window.location.hash).toBe('#/profile')
    // The page's own entry is left as it was found.
    expect(window.history.state).toBeNull()
    expect(events()).toContain('auth.sign_in_history_released')
  })

  it('Back past the first step closes the window', async () => {
    openSignInWindow('sign-in', 'test')
    act(() => window.history.back())
    await waitFor(() => expect(getSignInWindowState().open).toBe(false))
    expect(getSignInWindowState().frozenRoute).toBeNull()
    expect(window.location.hash).toBe('#/profile')
  })

  it('switching to Sign Up starts Clerk again at its first step', async () => {
    openSignInWindow('sign-in', 'test')
    await clerkStep('#/factor-one')
    act(() => setSignInWindowTab('sign-up'))
    expect(getSignInWindowState().tab).toBe('sign-up')
    expect(window.location.hash).toBe('#/')
    expect(sessionStorage.getItem('syntax.sign-in.tab.v1')).toBe('sign-up')
  })

  it('back from Google or an email link: the window reopens there so Clerk can finish', () => {
    sessionStorage.setItem('syntax.sign-in.tab.v1', 'sign-up')
    setAddress('#/sso-callback?__clerk_status=x')
    recoverSignInHistory()
    const state = getSignInWindowState()
    expect(state.open).toBe(true)
    expect(state.tab).toBe('sign-up')
    expect(state.frozenRoute).toBe('/')
    expect(events()).toContain('auth.sign_in_resumed')
    // Closing never goes back off the site: Home's address replaces this entry.
    closeSignInWindow('test')
    finishSignInWindowClose()
    expect(window.location.hash).toBe('#/')
    expect(getSignInWindowState().frozenRoute).toBeNull()
  })

  it('a reload in the middle of a sign-in puts the page address back', () => {
    window.history.replaceState({ sxSignIn: { from: '#/library', n: 2 } }, '', '/#/factor-one')
    recoverSignInHistory()
    expect(getSignInWindowState().open).toBe(false)
    expect(window.location.hash).toBe('#/library')
  })
})

describe('The CRT presence', () => {
  it('without an animation (tests, no stylesheet) it unmounts at once and says so', () => {
    const onGone = vi.fn()
    const { result, rerender } = renderHook(({ open }) => useCrtPresence(open, onGone), {
      initialProps: { open: false },
    })
    expect(result.current.present).toBe(false)
    expect(onGone).not.toHaveBeenCalled()
    rerender({ open: true })
    expect(result.current).toMatchObject({ present: true, state: 'open' })
    rerender({ open: false })
    expect(result.current.present).toBe(false)
    expect(onGone).toHaveBeenCalledOnce()
  })

  it('stays mounted, marked closed, until every closing animation has finished', async () => {
    let finish!: () => void
    const finished = new Promise<void>(resolve => {
      finish = resolve
    })
    const node = document.createElement('div')
    Object.assign(node, { getAnimations: () => [{ finished }] })
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ animationName: 'sx-sw-crt-out' } as CSSStyleDeclaration)
    const onGone = vi.fn()
    function Probe({ open }: { open: boolean }) {
      const presence = useCrtPresence(open, onGone)
      useState(() => presence.setNode(node))
      return presence.present ? <div data-testid="probe" data-state={presence.state} /> : null
    }
    const { rerender } = render(<Probe open={true} />)
    rerender(<Probe open={false} />)
    expect(screen.getByTestId('probe').getAttribute('data-state')).toBe('closed')
    expect(onGone).not.toHaveBeenCalled()
    await act(async () => {
      finish()
      await finished
    })
    expect(screen.queryByTestId('probe')).toBeNull()
    expect(onGone).toHaveBeenCalledOnce()
  })
})

describe('The window itself', () => {
  function renderWindow(signIn: 'not-configured' | 'offline' | 'unavailable', demoAvailable = false) {
    return render(
      <>
        <button type="button" data-testid="opener" onClick={() => openSignInWindow('sign-in', 'test')}>
          Sign In
        </button>
        <SignInWindow signIn={signIn} demoAvailable={demoAvailable} onDemoStarted={() => {}} />
      </>,
    )
  }

  it('is a labelled modal dialog; Escape closes it and focus returns to the button that opened it', () => {
    renderWindow('not-configured')
    const opener = screen.getByTestId('opener')
    opener.focus()
    fireEvent.click(opener)
    const win = screen.getByTestId('sign-in-window')
    expect(win.getAttribute('role')).toBe('dialog')
    expect(win.getAttribute('aria-modal')).toBe('true')
    const label = document.getElementById(win.getAttribute('aria-labelledby')!)
    expect(label?.textContent).toBe('Sign In to Syntax')
    expect(document.activeElement).toBe(win)
    expect(opener.closest('[inert]')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('sign-in-window')).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect(opener.closest('[inert]')).toBeNull()
    expect(getLogEntries().find(e => e.event === 'auth.sign_in_window_closed')?.data).toMatchObject({ reason: 'escape' })
  })

  it('a press on the backdrop closes it; a press inside does not', () => {
    renderWindow('not-configured')
    fireEvent.click(screen.getByTestId('opener'))
    fireEvent.mouseDown(screen.getByTestId('sign-in-window'))
    expect(screen.getByTestId('sign-in-window')).toBeTruthy()
    fireEvent.mouseDown(screen.getByTestId('sign-in-window-backdrop'))
    expect(screen.queryByTestId('sign-in-window')).toBeNull()
  })

  it('each problem says what happened, offers one next step and is logged', () => {
    const { unmount } = renderWindow('offline')
    fireEvent.click(screen.getByTestId('opener'))
    let problem = screen.getByTestId('sign-in-problem')
    expect(problem.getAttribute('data-kind')).toBe('offline')
    expect(problem.textContent).toContain("You're offline")
    expect(problem.textContent).toContain('carries on by itself')
    fireEvent.click(within(problem).getByTestId('sign-in-problem-close'))
    expect(screen.queryByTestId('sign-in-window')).toBeNull()
    expect(getLogEntries().find(e => e.event === 'auth.sign_in_problem_shown')?.data).toMatchObject({ kind: 'offline' })
    unmount()

    renderWindow('unavailable')
    fireEvent.click(screen.getByTestId('opener'))
    problem = screen.getByTestId('sign-in-problem')
    expect(problem.textContent).toContain("Sign in isn't loading")
    expect(within(problem).getByTestId('sign-in-retry').textContent).toBe('Try Again')
    // No account service: no Sign In / Sign Up choice to offer.
    expect(screen.queryByTestId('sign-in-tabs')).toBeNull()
  })

  it('the demo row shows only when the demo is offered', () => {
    const { unmount } = renderWindow('not-configured', true)
    fireEvent.click(screen.getByTestId('opener'))
    expect(screen.getByTestId('sign-in-demo').textContent).toContain('Try the Demo')
    unmount()
    resetSignInWindowForTest()
    renderWindow('not-configured', false)
    fireEvent.click(screen.getByTestId('opener'))
    expect(screen.queryByTestId('sign-in-demo')).toBeNull()
  })
})

describe('The page behind the window', () => {
  it("never follows Clerk's steps in the address: the route stays frozen until the window closes", async () => {
    localStorage.setItem(
      'syntax.site.prefs.v1',
      JSON.stringify({ onboarding: { status: 'skipped', step: 1, subject: null, goal: null } }),
    )
    setAccountChannel('dev')
    render(<SiteApp channelOverride="dev" preloadLibraryOnIdle={false} />)
    expect(await screen.findByTestId('page-profile')).toBeTruthy()
    fireEvent.click(screen.getByTestId('profile-sign-in'))
    expect(screen.getByTestId('sign-in-window')).toBeTruthy()
    await clerkStep('#/factor-one')
    expect(screen.getByTestId('page-profile')).toBeTruthy()
    expect(screen.queryByTestId('page-not-here')).toBeNull()
    fireEvent.click(screen.getByTestId('sign-in-close'))
    await waitFor(() => expect(window.location.hash).toBe('#/profile'))
    expect(screen.getByTestId('page-profile')).toBeTruthy()
  })
})
