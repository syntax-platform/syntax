// The OAuth connect screen: ready approval flow, in-place loading, confirmation beat, fade-out
// handoff, cancel flow, inline/card error recovery, missing client_id, and refused requests.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import * as server from '../core/server'
import { ConnectPage, parseRedirectOrigin } from '../connect/ConnectPage'

function open(search: string) {
  const { hook, searchHook } = memoryLocation({ path: search ? `/connect?${search}` : '/connect' })
  return render(
    <Router hook={hook} searchHook={searchHook}>
      <ConnectPage />
    </Router>,
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => {
    resolve = res
  })
  return { promise, resolve }
}

const SAMPLE_QUERY =
  'client_id=claude-1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&response_type=code&state=xyz'

describe('parseRedirectOrigin', () => {
  it('returns the origin for valid http and https URLs and null otherwise', () => {
    expect(parseRedirectOrigin('https://claude.ai/api/mcp/auth_callback?x=1')).toBe('https://claude.ai')
    expect(parseRedirectOrigin('http://localhost:3000/callback')).toBe('http://localhost:3000')
    expect(parseRedirectOrigin('javascript:alert(1)')).toBeNull()
    expect(parseRedirectOrigin('not-a-url')).toBeNull()
    expect(parseRedirectOrigin(null)).toBeNull()
  })
})

describe('the connect screen when the request was refused', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resetAccountStoreForTest()
  })

  it('names an unknown app in plain words and offers Go to Syntax', () => {
    open('problem=invalid_client')
    expect(screen.getByTestId('connect-failed').textContent).toContain('add Syntax again')
    expect(screen.getByTestId('connect-home').textContent).toBe('Go to Syntax')
  })

  it('gives any other problem the same way forward', () => {
    open('problem=invalid_request')
    expect(screen.getByTestId('connect-failed').textContent).toContain('connect again')
    expect(screen.queryByTestId('connect-retry')).toBeNull()
  })

  it('shows a clear message when client_id is missing', () => {
    syncClerkUser({ uid: 'u1', displayName: 'Ada Lovelace', email: 'ada@example.com', provider: 'clerk' })
    open('')
    expect(screen.getByTestId('connect-failed').textContent).toContain('No AI app is asking to connect')
    expect(screen.getByTestId('connect-home').textContent).toBe('Go to Syntax')
    expect(screen.queryByTestId('connect-retry')).toBeNull()
  })
})

describe('the connect screen approval and decline flows', () => {
  let assignSpy: ReturnType<typeof vi.fn>
  const originalLocation = window.location

  beforeEach(() => {
    vi.useFakeTimers()
    syncClerkUser({
      uid: 'u1',
      displayName: 'Ada Lovelace',
      email: 'ada@example.com',
      provider: 'clerk',
    })
    assignSpy = vi.fn()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    resetAccountStoreForTest()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it('renders the ready card with account identity row, scope, and redirect origin', async () => {
    vi.spyOn(server, 'callServer').mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
    open(SAMPLE_QUERY)

    await act(async () => {
      await Promise.resolve()
    })

    const card = screen.getByTestId('connect-ask')
    expect(card.textContent).toContain('Connect Claude to Syntax')
    expect(card.textContent).toContain('Claude will be able to create and edit courses in your Syntax account. Only you can publish a course.')
    expect(card.textContent).toContain('You can disconnect Claude anytime in Create.')

    const accountRow = screen.getByTestId('connect-account')
    expect(accountRow.textContent).toContain('Ada Lovelace')
    expect(accountRow.textContent).toContain('ada@example.com')

    expect(screen.getByTestId('connect-allow').textContent).toBe('Continue')
    expect(screen.getByTestId('connect-decline').textContent).toBe('Cancel')
    expect(screen.getByTestId('connect-origin').textContent).toBe('Continuing will return you to https://claude.ai')
  })

  it('keeps the card and account visible while connecting, shows a confirmation beat, fades out, and redirects', async () => {
    const postReply = deferred<server.ServerReply<{ redirect: string }>>()
    const callSpy = vi
      .spyOn(server, 'callServer')
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockReturnValueOnce(postReply.promise)

    open(SAMPLE_QUERY)
    await act(async () => {
      await Promise.resolve()
    })

    const allowBtn = screen.getByTestId('connect-allow') as HTMLButtonElement
    const cancelBtn = screen.getByTestId('connect-decline') as HTMLButtonElement

    fireEvent.click(allowBtn)

    // In-place loading: card and account remain visible, Continue shows Connecting..., Cancel is disabled.
    expect(screen.getByTestId('connect-ask')).toBeTruthy()
    expect(screen.getByTestId('connect-account')).toBeTruthy()
    expect(allowBtn.textContent).toContain('Connecting...')
    expect(allowBtn.getAttribute('aria-busy')).toBe('true')
    expect(cancelBtn.disabled).toBe(true)
    expect(callSpy).toHaveBeenLastCalledWith(
      'POST',
      '/api/connect',
      expect.objectContaining({
        allow: true,
        client_id: 'claude-1',
        redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
        response_type: 'code',
        state: 'xyz',
      }),
    )

    // Server approves: brief confirmation beat before fade-out.
    await act(async () => {
      postReply.resolve({ ok: true, value: { redirect: 'https://claude.ai/api/mcp/auth_callback?code=abc' } })
      await Promise.resolve()
    })

    expect(allowBtn.textContent).toContain('Connected')
    expect(screen.getByTestId('connect-account').getAttribute('data-confirmed')).toBe('true')
    expect(screen.getByTestId('connect-ask').getAttribute('data-leaving')).toBeNull()
    expect(assignSpy).not.toHaveBeenCalled()

    // After confirmation beat (320ms), card begins fading out.
    await act(async () => {
      vi.advanceTimersByTime(320)
    })
    expect(screen.getByTestId('connect-ask').getAttribute('data-leaving')).toBe('true')
    expect(assignSpy).not.toHaveBeenCalled()

    // After fade completes (240ms + fallback buffer), browser navigates to redirect URL.
    await act(async () => {
      vi.advanceTimersByTime(260)
    })
    expect(assignSpy).toHaveBeenCalledTimes(1)
    expect(assignSpy).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?code=abc')
  })

  it('declines cleanly when Cancel is pressed and redirects after fade-out', async () => {
    const callSpy = vi
      .spyOn(server, 'callServer')
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockResolvedValueOnce({ ok: true, value: { redirect: 'https://claude.ai/api/mcp/auth_callback?error=access_denied' } })

    open(SAMPLE_QUERY)
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-decline'))
      await Promise.resolve()
    })

    expect(callSpy).toHaveBeenLastCalledWith(
      'POST',
      '/api/connect',
      expect.objectContaining({ allow: false, client_id: 'claude-1' }),
    )
    expect(screen.getByTestId('connect-ask').getAttribute('data-leaving')).toBe('true')

    await act(async () => {
      vi.advanceTimersByTime(260)
    })
    expect(assignSpy).toHaveBeenCalledWith('https://claude.ai/api/mcp/auth_callback?error=access_denied')
  })

  it('shows an inline alert on retryable submit errors and allows retrying without leaving the card', async () => {
    vi.spyOn(server, 'callServer')
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })
      .mockResolvedValueOnce({ ok: false, why: 'offline', status: 0, say: 'Could not reach Syntax. Check your connection and try again.' })
      .mockResolvedValueOnce({ ok: true, value: { redirect: 'https://claude.ai/api/mcp/auth_callback?code=ok' } })

    open(SAMPLE_QUERY)
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-allow'))
      await Promise.resolve()
    })

    const alert = screen.getByTestId('connect-inline-error')
    expect(alert.getAttribute('role')).toBe('alert')
    expect(alert.textContent).toContain('Could not reach Syntax')
    expect((screen.getByTestId('connect-allow') as HTMLButtonElement).disabled).toBe(false)

    // Retry succeeds.
    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-allow'))
      await Promise.resolve()
    })
    expect(screen.queryByTestId('connect-inline-error')).toBeNull()
    expect(screen.getByTestId('connect-allow').textContent).toContain('Connected')
  })

  it('offers Try Again when loading the app name fails with a server error', async () => {
    vi.spyOn(server, 'callServer')
      .mockResolvedValueOnce({ ok: false, why: 'failed', status: 503, say: 'Syntax is briefly busy. Try again in a moment.' })
      .mockResolvedValueOnce({ ok: true, value: { name: 'Claude' } })

    open(SAMPLE_QUERY)
    await act(async () => {
      await Promise.resolve()
    })

    expect(screen.getByTestId('connect-failed').textContent).toContain('briefly busy')
    expect(screen.getByTestId('connect-retry').textContent).toBe('Try Again')

    await act(async () => {
      fireEvent.click(screen.getByTestId('connect-retry'))
      await Promise.resolve()
    })

    expect(screen.getByTestId('connect-ask').textContent).toContain('Connect Claude to Syntax')
  })
})
