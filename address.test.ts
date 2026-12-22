import { describe, expect, it } from 'vitest'
import { addressesFor, buildAddresses } from './address'

describe('the one address setting', () => {
  it('puts the website on a domain and the app on app.<domain>', () => {
    expect(addressesFor('https://example.org/')).toEqual({
      website: 'https://example.org/',
      app: 'https://app.example.org/',
      websiteBase: '/',
      appBase: '/',
    })
  })

  it('lets a build name another address, and serves a preview under its own path', () => {
    expect(buildAddresses({ SYNTAX_ADDRESS: 'https://example.org/' }).app).toBe('https://app.example.org/')
    expect(buildAddresses({ VITE_BASE: '/pr-12/' })).toEqual({ website: '/pr-12/', app: '/pr-12/app/', websiteBase: '/pr-12/', appBase: '/pr-12/app/' })
    expect(buildAddresses({ VITE_BASE: '/' }).appBase).toBe('/app/')
    expect(buildAddresses({}).app).toBe('https://app.syntax1.one/')
    expect(buildAddresses({}).appBase).toBe('/')
  })
})
