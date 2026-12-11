import { describe, expect, it } from 'vitest'
import { hrefForScope, scopeFromSearch } from '../src/lib/courseScope'

describe('course tabs in the address', () => {
  it('reads Mine, Shared, and a workspace, and treats anything else as All', () => {
    expect(scopeFromSearch('')).toBe('all')
    expect(scopeFromSearch('?scope=mine')).toBe('mine')
    expect(scopeFromSearch('?scope=shared')).toBe('shared')
    expect(scopeFromSearch('?scope=ws:room/folder')).toBe('ws:room/folder')
    expect(scopeFromSearch('?scope=community')).toBe('all')
    expect(scopeFromSearch('?scope=')).toBe('all')
  })

  it('keeps the tab in the address and drops the one-shot new-workspace flag', () => {
    expect(hrefForScope('http://course.local/?workspace=new', 'all')).toBe('/')
    expect(hrefForScope('http://course.local/?scope=mine', 'mine')).toBe('/?scope=mine')
    expect(hrefForScope('http://course.local/', 'shared')).toBe('/?scope=shared')
    expect(hrefForScope('http://course.local/?scope=mine', 'all')).toBe('/')
  })

  it('round-trips a workspace folder through the query string', () => {
    const href = hrefForScope('http://course.local/?keep=1', 'ws:room/folder')
    expect(scopeFromSearch(href.slice(href.indexOf('?')))).toBe('ws:room/folder')
    expect(href).toContain('keep=1')
  })
})
