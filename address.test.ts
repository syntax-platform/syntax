import { describe, expect, it } from 'vitest'
import { addressesFor, buildAddresses } from './address'

describe('the one address setting', () => {
  it('keeps everything under a GitHub path, with the app inside it', () => {
    expect(addressesFor('https://syntax-platform.github.io/syntax/')).toEqual({
      website: 'https://syntax-platform.github.io/syntax/',
      app: 'https://syntax-platform.github.io/syntax/app/',
      websiteBase: '/syntax/',
      appBase: '/syntax/app/',
    })
  })

  it('reads a path given without its last slash the same way', () => {
    expect(addressesFor('https://syntax-platform.github.io/syntax').app).toBe('https://syntax-platform.github.io/syntax/app/')
  })

  it('puts the website on a domain and the app on app.<domain>', () => {
    expect(addressesFor('https://example.org/')).toEqual({
      website: 'https://example.org/',
      app: 'https://app.example.org/',
      websiteBase: '/',
      appBase: '/',
    })
  })

  it('lets a build name another address, and keeps the deploy workflows path working', () => {
    expect(buildAddresses({ SYNTAX_ADDRESS: 'https://example.org/' }).app).toBe('https://app.example.org/')
    expect(buildAddresses({ VITE_BASE: '/pr-12/' })).toEqual({ website: '/pr-12/', app: '/pr-12/app/', websiteBase: '/pr-12/', appBase: '/pr-12/app/' })
    expect(buildAddresses({ VITE_BASE: '/' }).appBase).toBe('/app/')
    expect(buildAddresses({}).app).toBe('https://app.syntax1.one/')
    expect(buildAddresses({}).appBase).toBe('/')
  })
})
