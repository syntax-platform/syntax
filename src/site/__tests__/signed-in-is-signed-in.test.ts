import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAccountStoreForTest, setSessionStatus, syncClerkUser } from '../account'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { callServer } from '../core/server'

const ANN = { uid: 'u1', displayName: 'Ann', provider: 'clerk' as const }
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.syntax1.one'))
afterEach(() => {
  setSessionTokenGetter(null)
  resetAccountStoreForTest()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('somebody who is signed in is never told to sign in', () => {
  it('waits for sign-in to answer instead of refusing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ here: true })))
    setSessionStatus('hydrating')
    const reply = callServer('GET', '/api/courses/one')
    setSessionTokenGetter(async () => 'pass')
    syncClerkUser(ANN)
    expect(await reply).toEqual({ ok: true, value: { here: true } })
  })

  it('says it is a problem of ours when their pass cannot be had or is not taken', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ error: 'no' }, 401)))
    syncClerkUser(ANN)
    setSessionTokenGetter(async () => null)
    expect(await callServer('GET', '/api/a')).toMatchObject({ ok: false, why: 'failed' })
    setSessionTokenGetter(async () => 'pass')
    expect(await callServer('GET', '/api/b')).toMatchObject({ ok: false, why: 'failed', status: 401 })
  })

  it('tells somebody who is signed out to sign in', async () => {
    expect(await callServer('GET', '/api/a')).toMatchObject({ ok: false, why: 'signed-out' })
  })
})
