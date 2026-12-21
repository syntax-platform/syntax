import { describe, expect, it, beforeEach } from 'vitest'
import { migrateLegacyHashUrl, resolveLegacyHashUrl } from '../frame/legacyHash'

describe('clean URLs and legacy #/ migration', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('resolves legacy #/ root to /', () => {
    expect(resolveLegacyHashUrl('/', '', '#/')).toBe('/')
  })

  it('resolves legacy #/ paths to clean paths', () => {
    expect(resolveLegacyHashUrl('/', '', '#/library')).toBe('/library')
    expect(resolveLegacyHashUrl('/', '', '#/settings/courses')).toBe('/settings/courses')
    expect(resolveLegacyHashUrl('/', '', '#/course/sample-modular-clocks')).toBe('/course/sample-modular-clocks')
  })

  it('preserves query parameters from legacy #/ URLs (e.g. OAuth connect)', () => {
    expect(resolveLegacyHashUrl('/', '', '#/connect?client_id=abc&state=xyz')).toBe('/connect?client_id=abc&state=xyz')
    expect(resolveLegacyHashUrl('/', '', '#/create?publish=course-42')).toBe('/create?publish=course-42')
  })

  it('merges existing search params with hash query params', () => {
    expect(resolveLegacyHashUrl('/', '?foo=1', '#/library?show=not-started')).toBe('/library?foo=1&show=not-started')
  })

  it('leaves clean URLs and in-page anchors untouched', () => {
    expect(resolveLegacyHashUrl('/library', '', '')).toBeNull()
    expect(resolveLegacyHashUrl('/library', '?show=all', '')).toBeNull()
    expect(resolveLegacyHashUrl('/', '', '#site-main-content')).toBeNull()
    expect(resolveLegacyHashUrl('/create', '', '#flow-lesson-1')).toBeNull()
  })

  it('leaves Clerk hash steps untouched so embedded auth forms keep working', () => {
    expect(resolveLegacyHashUrl('/', '', '#/sign-in')).toBeNull()
    expect(resolveLegacyHashUrl('/', '', '#/sign-up/continue')).toBeNull()
    expect(resolveLegacyHashUrl('/', '', '#/verify-email-address')).toBeNull()
    expect(resolveLegacyHashUrl('/', '', '#/sso-callback')).toBeNull()
  })

  it('migrateLegacyHashUrl replaces window.location via history.replaceState', () => {
    window.history.replaceState(null, '', '/#/connect?client_id=test-app&state=s1')
    const migrated = migrateLegacyHashUrl()
    expect(migrated).toBe('/connect?client_id=test-app&state=s1')
    expect(window.location.pathname).toBe('/connect')
    expect(window.location.search).toBe('?client_id=test-app&state=s1')
    expect(window.location.hash).toBe('')
  })

  it('migrateLegacyHashUrl is a no-op on clean URLs', () => {
    window.history.replaceState(null, '', '/library?show=all')
    expect(migrateLegacyHashUrl()).toBeNull()
    expect(window.location.pathname).toBe('/library')
    expect(window.location.search).toBe('?show=all')
    expect(window.location.hash).toBe('')
  })
})
