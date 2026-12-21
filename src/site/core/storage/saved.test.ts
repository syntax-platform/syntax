import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { groupOf, keysOf, SAVED, storedKeysOf } from './saved'
import { clearAllLocalAccountData } from '../auth/deviceOwner'

const SRC = join(__dirname, '../../..')

// A message name sent between windows, not a saved key.
const NOT_KEYS = new Set(['syntax.hello'])

// What the old demo account put aside. A browser may still hold a copy of these (endOldDemo.ts).
const DEMO_KEYS_BEFORE = [
  'syntax.lesson.loop.v1', 'syntax.site.library-left.v1', 'syntax.create.drafts.v1', 'syntax.site.extensions.v1',
  'syntax.site.progress.v1', 'syntax.lesson-activity.v1', 'syntax.home.recency.v1', 'syntax.library.order.v1',
  'syntax.library.last-count.v1', 'syntax.search.recent.v1', 'syntax.profile.v1', 'syntax.site.had-course.v1',
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

describe('the one list of saved keys', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('names every saved key written in the code', () => {
    const missing: string[] = []
    for (const file of sourceFiles(SRC)) {
      for (const [, text] of readFileSync(file, 'utf8').matchAll(/['"`](syntax\.[A-Za-z0-9_.:-]+)['"`]/g)) {
        if (NOT_KEYS.has(text!) || groupOf(text!) || SAVED.some(item => item.family && item.key.startsWith(text!))) continue
        missing.push(`${relative(SRC, file)}: ${text}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('names each key once', () => {
    const keys = SAVED.map(item => item.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('never takes a key the old demo put aside out of learning', () => {
    for (const key of DEMO_KEYS_BEFORE) expect(groupOf(key), key).toBe('learning')
  })

  it('finds the group of a key, a family member and an unreadable copy', () => {
    expect(groupOf('syntax.site.progress.v1')).toBe('learning')
    expect(groupOf('syntax-flow-added:abc')).toBe('learning')
    expect(groupOf('syntax.site.progress.v1.unreadable.2')).toBe('learning')
    expect(groupOf('syntax.problem.v1.r1')).toBe('device')
    expect(groupOf('syntax.nothing.v1')).toBeNull()
    expect(keysOf('screen')).toEqual(['syntax.welcome.entry.v1', 'syntax.welcome.return.v1', 'syntax.home.announcement-closed.v1'])
  })

  it('finds the stored members of a family', () => {
    localStorage.setItem('syntax-flow-added:a', '1')
    localStorage.setItem('syntax.problem.v1.r1', '{}')
    expect(storedKeysOf('learning')).toContain('syntax-flow-added:a')
    expect(storedKeysOf('learning')).not.toContain('syntax.problem.v1.r1')
  })

  it('removes learning and screen keys on Delete Everything, and keeps device keys', () => {
    localStorage.setItem('syntax.create.drafts.v1', '[]')
    localStorage.setItem('syntax.installed.order.v1', '["a"]')
    localStorage.setItem('syntax-flow-added:a', '1')
    localStorage.setItem('syntax.welcome.entry.v1', 'done')
    localStorage.setItem('syntax.device.owner.v1', 'user_1')
    clearAllLocalAccountData()
    for (const key of ['syntax.create.drafts.v1', 'syntax.installed.order.v1', 'syntax-flow-added:a', 'syntax.welcome.entry.v1'])
      expect(localStorage.getItem(key), key).toBeNull()
    expect(localStorage.getItem('syntax.device.owner.v1')).toBe('user_1')
  })
})
