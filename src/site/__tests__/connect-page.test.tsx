// Full state and motion-handoff tests for the MCP OAuth Connect screen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { clearReturnRoute, readReturnRoute } from '../welcome/returnPath'

const serverMock = vi.hoisted(() => ({
  callServer: vi.fn(),
}))

const authMock = vi.hoisted(() => ({
  signOut: vi.fn(async () => true),
}))

const channelMock = vi.hoisted(() => ({ getChannel: vi.fn(() => 'stable') }))

vi.mock('../core/channel', async original => ({ ...(await original<object>()), getChannel: channelMock.getChannel }))

vi.mock('../core/server', () => ({
  callServer: serverMock.callServer,
}))

vi.mock('../core/auth/clerkAuth', async original => {
  const real = await original<typeof import('../core/auth/clerkAuth')>()
  return {
    ...real,
    useAuthActions: () => ({
      signIn: vi.fn(),
      signUp: vi.fn(),
      signOut: authMock.signOut,
    }),
  }
})

import { ConnectPage } from '../connect/ConnectPage'

function mockMatchMedia(reducedMotion = false) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce') ? reducedMotion : false,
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

const VALID_QUERY =
  'client_id=claude-app&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&response_type=code&state=abc123'

function openConnect(search = VALID_QUERY, onRedirect?: (url: string) => void) {
  const { hook, searchHook } = memoryLocation({ path: `/connect?${search}` })
  render(
    <Router hook={hook} searchHook={searchHook}>
      <ConnectPage onRedirect={onRedirect} />
    </Router>,
  )
}

beforeEach(() => {
  vi.useRealTimers()
  mockMatchMedia(false)
  localStorage.clear()
  sessionStorage.clear()
  clearReturnRoute()
  resetAccountStoreForTest()
  serverMock.callServer.mockReset()
  authMock.signOut.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  clearReturnRoute()
  vi.restoreAllMocks()
})

describe('ConnectPage: Mobbin-quality MCP OAuth consent screen', () => {
  it('waits in the shape of the question, and asks the server nothing before somebody is signed in', async () => {
    syncClerkUser(null)
    openConnect()
    const card = screen.getByTestId('connect-waiting')
    const mark = card.querySelector('.sx-connect-badge .sx-s')
    expect(serverMock.callServer).not.toHaveBeenCalled()
    serverMock.callServer.mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
    act(() => syncClerkUser({ uid: 'u-ada', displayName: 'Ada Lovelace', email: 'ada@syntax.org', provider: 'clerk' }))
    // The same card with the same S, from the wait to the question.
    expect(await screen.findByTestId('connect-ask')).toBe(card)
    expect(card.querySelector('.sx-connect-badge .sx-s')).toBe(mark)
  })

  it('shows the signed-in account row, Continue above Cancel, and redirect origin footnote', async () => {
    syncClerkUser({
      uid: 'u-ada',
      displayName: 'Ada Lovelace',
      email: 'ada@syntax.org',
      provider: 'clerk',
    })
    serverMock.callServer.mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })

    openConnect()
    const card = await screen.findByTestId('connect-ask')
    expect(card.textContent).toContain('Connect Claude to Syntax')
    expect(screen.getByTestId('connect-account-name').textContent).toBe('Ada Lovelace')
    expect(screen.getByTestId('connect-account-email').textContent).toBe('ada@syntax.org')
    expect(screen.getByTestId('connect-switch').textContent).toBe('Switch')
    expect(screen.getByTestId('connect-caption').textContent).toContain('disconnect Claude anytime in Create')
    expect(screen.getByTestId('connect-allow').textContent).toBe('Continue')
    expect(screen.getByTestId('connect-decline').textContent).toBe('Cancel')
    expect(screen.getByTestId('connect-redirect-note').textContent).toContain('https://claude.ai/api/mcp/auth_callback')
  })

  it.each([
    ['beta', 'https://api-beta.syntax1.one', 'https://api-beta.syntax1.one'],
    ['beta', 'https://evil.test', undefined],
    ['stable', 'https://api-beta.syntax1.one', undefined],
  ])('on %s, asked from %s, sends the sign-in to %s', async (channel, asked, sentTo) => {
    channelMock.getChannel.mockReturnValue(channel)
    syncClerkUser({ uid: 'u-ada', displayName: 'Ada Lovelace', email: 'ada@syntax.org', provider: 'clerk' })
    serverMock.callServer.mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
    openConnect(`${VALID_QUERY}&server=${encodeURIComponent(asked)}`)
    await screen.findByTestId('connect-ask')
    expect(serverMock.callServer.mock.calls[0]![3]).toEqual({ server: sentTo })
  })

  it('runs Continue inline loading, then Connected confirmation beat, then fade-out before redirecting', async () => {
    vi.useFakeTimers()
    const assign = vi.fn()

    syncClerkUser({
      uid: 'u-ada',
      displayName: 'Ada Lovelace',
      email: 'ada@syntax.org',
      provider: 'clerk',
    })

    let resolvePost!: (value: unknown) => void
    serverMock.callServer
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockImplementationOnce(() => new Promise(resolve => { resolvePost = resolve }))

    openConnect(VALID_QUERY, assign)
    await act(async () => {
      await Promise.resolve()
    })

    const card = screen.getByTestId('connect-ask')
    const continueBtn = screen.getByTestId('connect-allow') as HTMLButtonElement
    const cancelBtn = screen.getByTestId('connect-decline') as HTMLButtonElement

    fireEvent.click(continueBtn)
    // Inline loading: card and account row stay intact, Cancel disabled, Continue busy.
    expect(card.getAttribute('data-phase')).toBe('approving')
    expect(screen.getByTestId('connect-account-row')).toBeTruthy()
    expect(continueBtn.textContent).toContain('Connecting')
    expect(continueBtn.getAttribute('aria-busy')).toBe('true')
    expect(cancelBtn.disabled).toBe(true)

    await act(async () => {
      resolvePost({ ok: true, value: { redirect: 'https://claude.ai/api/mcp/auth_callback?code=ok' } })
      await Promise.resolve()
    })

    // Beat 1: Connected confirmation with confirmed account highlight.
    expect(card.getAttribute('data-phase')).toBe('confirmed')
    expect(continueBtn.textContent).toContain('Connected')
    expect(screen.getByTestId('connect-account-row').getAttribute('data-confirmed')).toBe('true')
    expect(screen.getByTestId('connect-account-confirmed')).toBeTruthy()
    expect(assign).not.toHaveBeenCalled()

    // Beat 2: Fade-out after 320ms beat.
    await act(async () => {
      vi.advanceTimersByTime(320)
    })
    expect(card.getAttribute('data-phase')).toBe('leaving')
    expect(assign).not.toHaveBeenCalled()

    // Redirect after 240ms fade-out.
    await act(async () => {
      vi.advanceTimersByTime(240)
    })
    expect(assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=ok')
  })

  it('fades out and redirects when Cancel is pressed', async () => {
    vi.useFakeTimers()
    const assign = vi.fn()

    syncClerkUser({
      uid: 'u-ada',
      displayName: 'Ada Lovelace',
      provider: 'clerk',
    })
    serverMock.callServer
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockResolvedValueOnce({ ok: true, value: { redirect: 'https://claude.ai/api/mcp/auth_callback?error=access_denied' } })

    openConnect(VALID_QUERY, assign)
    await act(async () => {
      await Promise.resolve()
    })

    const card = screen.getByTestId('connect-ask')
    fireEvent.click(screen.getByTestId('connect-decline'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(card.getAttribute('data-phase')).toBe('leaving-cancel')
    await act(async () => {
      vi.advanceTimersByTime(180)
    })
    expect(assign).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?error=access_denied')
  })

  it('keeps the user on the card with an inline alert on error so they can retry', async () => {
    syncClerkUser({
      uid: 'u-ada',
      displayName: 'Ada Lovelace',
      email: 'ada@syntax.org',
      provider: 'clerk',
    })
    serverMock.callServer
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockResolvedValueOnce({ ok: false, status: 503, why: 'offline', say: 'Could not reach Syntax right now.' })

    openConnect()
    await screen.findByTestId('connect-ask')
    fireEvent.click(screen.getByTestId('connect-allow'))

    const alert = await screen.findByTestId('connect-inline-error')
    expect(alert.getAttribute('role')).toBe('alert')
    expect(alert.textContent).toContain('Could not reach Syntax right now.')
    expect((screen.getByTestId('connect-allow') as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByTestId('connect-decline') as HTMLButtonElement).disabled).toBe(false)
  })

  it('Switch preserves #/connect return path and signs out to switch accounts', async () => {
    syncClerkUser({
      uid: 'u-ada',
      displayName: 'Ada Lovelace',
      email: 'ada@syntax.org',
      provider: 'clerk',
    })
    serverMock.callServer.mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })

    openConnect()
    await screen.findByTestId('connect-ask')
    fireEvent.click(screen.getByTestId('connect-switch'))

    await vi.waitFor(() => expect(authMock.signOut).toHaveBeenCalledOnce())
    expect(readReturnRoute()).toBe(`/connect?${VALID_QUERY}`)
  })
})

describe('an AI that asks to run Syntax', () => {
  it('says so, and is agreed to only as shown', async () => {
    syncClerkUser({ uid: 'u-sam', displayName: 'Sam', email: 'sam@example.com', provider: 'clerk' })
    serverMock.callServer.mockImplementation(async (method: string) => method === 'GET'
      ? { ok: true, value: { name: 'Claude', admin: true } }
      : { ok: true, value: { redirect: 'https://claude.ai/done' } })
    openConnect(`${VALID_QUERY}&scope=admin`)
    expect((await screen.findByTestId('connect-ask')).textContent).toContain('Let Claude Run Syntax')
    expect(serverMock.callServer.mock.calls[0]![1]).toContain('scope=admin')
    await act(async () => { fireEvent.click(screen.getByText('Allow as Admin')) })
    const sent = serverMock.callServer.mock.calls.find(([method]) => method === 'POST')!
    expect(sent[2]).toMatchObject({ allow: true, shownAsAdmin: true, scope: 'admin' })
  })
})
