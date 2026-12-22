import { afterEach, describe, expect, it, vi } from 'vitest'

describe('addresses', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('resolves community.html against app root even from nested routes', async () => {
    window.history.replaceState(null, '', '/settings/community')
    const { COMMUNITY_URL, APP_URL } = await import('./addresses')
    expect(COMMUNITY_URL).toBe(`${window.location.origin}/community.html`)
    expect(APP_URL).toBe(`${window.location.origin}/`)
  })
})
