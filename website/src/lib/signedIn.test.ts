import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { groupOf } from '../../../src/site/core/storage/saved'
import { signedIn } from './signedIn'

const account = { displayName: 'Ada', provider: 'clerk', uid: 'u1' }

function browser(saved: Record<string, unknown>) {
  return { getItem: (key: string) => (key in saved ? (typeof saved[key] === 'string' ? (saved[key] as string) : JSON.stringify(saved[key])) : null) }
}

describe('whether the landing page says Continue Learning', () => {
  it('says no when nobody is signed in, whatever progress is saved', () => {
    expect(signedIn(browser({}))).toBe(false)
    expect(signedIn(browser({ 'syntax.site.progress.v1': { clocks: { lastOpenedLessonId: 'two', lastOpenedAt: 5 } } }))).toBe(false)
    expect(signedIn(browser({ 'syntax.account.v3': '{broken' }))).toBe(false)
  })

  it('says yes for a signed-in account in either saved shape, and for the demo', () => {
    expect(signedIn(browser({ 'syntax.account.v3': account }))).toBe(true)
    expect(signedIn(browser({ 'syntax.account.v3': { state: { account }, version: 0 } }))).toBe(true)
    expect(signedIn(browser({ 'syntax.demo.active.v1': '1' }))).toBe(true)
  })

  it('reads only keys the app has named', () => {
    const keys = readFileSync('website/src/lib/signedIn.ts', 'utf8').match(/'syntax\.[^']+'/g) ?? []
    expect(keys).toHaveLength(2)
    for (const key of keys) expect(groupOf(key.slice(1, -1))).not.toBeNull()
  })
})

describe('the start buttons', () => {
  it('open the app at Home, never a lesson', () => {
    const layout = readFileSync('website/src/layouts/Layout.astro', 'utf8')
    expect(layout).not.toMatch(/\.href\s*=/)
    expect(readFileSync('website/src/components/StartKey.astro', 'utf8')).toMatch(/href=\{APP\}/)
  })
})
