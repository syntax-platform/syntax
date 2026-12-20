import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { groupOf } from '../../../src/site/core/storage/saved'
import { leftOff } from './leftOff'

const account = { displayName: 'Ada', provider: 'clerk', uid: 'u1' }
const course = { id: 'clocks' }
const opened = (over = {}) => ({ clocks: { completedLessonIds: [], lastOpenedLessonId: 'two', lastOpenedAt: 5, ...over } })

function browser(saved: Record<string, unknown>) {
  return { getItem: (key: string) => (key in saved ? (typeof saved[key] === 'string' ? (saved[key] as string) : JSON.stringify(saved[key])) : null) }
}

describe('where a learner left off', () => {
  it('is nothing when nobody is signed in, whatever else is saved', () => {
    expect(leftOff(browser({}))).toBeNull()
    expect(leftOff(browser({ 'syntax.site.extensions.v1': [course], 'syntax.site.progress.v1': opened() }))).toBeNull()
    expect(leftOff(browser({ 'syntax.account.v3': '{broken' }))).toBeNull()
  })

  it('is Home for someone signed in who has opened nothing', () => {
    expect(leftOff(browser({ 'syntax.account.v3': account }))).toBe('')
    expect(leftOff(browser({ 'syntax.account.v3': { state: { account }, version: 0 } }))).toBe('')
    expect(leftOff(browser({ 'syntax.demo.active.v1': '1' }))).toBe('')
  })

  it('is the lesson opened last, in a course still on the device', () => {
    const progress = { ...opened(), gone: { completedLessonIds: [], lastOpenedLessonId: 'x', lastOpenedAt: 9 } }
    expect(leftOff(browser({ 'syntax.account.v3': account, 'syntax.site.extensions.v1': [course], 'syntax.site.progress.v1': progress }))).toBe('#/course/clocks/lesson/two')
  })

  it('is Home once that lesson is finished, or when the progress cannot be read', () => {
    const signedIn = { 'syntax.account.v3': account, 'syntax.site.extensions.v1': [course] }
    expect(leftOff(browser({ ...signedIn, 'syntax.site.progress.v1': opened({ completedLessonIds: ['two'] }) }))).toBe('')
    expect(leftOff(browser({ ...signedIn, 'syntax.site.progress.v1': '{broken' }))).toBe('')
  })

  it('reads only keys the app has named', () => {
    const keys = readFileSync('website/src/lib/leftOff.ts', 'utf8').match(/'syntax\.[^']+'/g) ?? []
    expect(keys).toHaveLength(4)
    for (const key of keys) expect(groupOf(key.slice(1, -1))).not.toBeNull()
  })
})
