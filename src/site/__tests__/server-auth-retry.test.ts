import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { callServer } from '../core/server'

beforeEach(() => {
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.syntax1.one')
})

afterEach(() => {
  setSessionTokenGetter(null)
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('callServer 401 token refresh retry', () => {
  it('retries once with skipCache: true when a cached Clerk JWT gets 401', async () => {
    const getToken = vi.fn(async (opts?: { skipCache?: boolean }) =>
      opts?.skipCache ? 'fresh.jwt.token' : 'stale.jwt.token',
    )
    setSessionTokenGetter(getToken)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 'not_signed_in', error: 'the token has expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ connections: [{ id: 'c1', name: 'ChatGPT' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const reply = await callServer<{ connections: { id: string; name: string }[] }>('GET', '/api/connections')
    expect(reply).toEqual({ ok: true, value: { connections: [{ id: 'c1', name: 'ChatGPT' }] } })
    expect(getToken).toHaveBeenNthCalledWith(1, undefined)
    expect(getToken).toHaveBeenNthCalledWith(2, { skipCache: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns signed-out if the force-refreshed token also returns 401', async () => {
    const getToken = vi.fn(async (opts?: { skipCache?: boolean }) =>
      opts?.skipCache ? 'fresh.jwt.token' : 'stale.jwt.token',
    )
    setSessionTokenGetter(getToken)

    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ code: 'not_signed_in', error: 'revoked' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const reply = await callServer('GET', '/api/connections')
    expect(reply.ok).toBe(false)
    if (!reply.ok) expect(reply.why).toBe('signed-out')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
