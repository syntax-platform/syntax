import { afterEach, expect, it, vi } from 'vitest'
import { applySyntaxBackup, parseSyntaxBackup } from '../core/storage/deviceBackup'

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

it('never rolls back from a partial snapshot', () => {
  localStorage.setItem('syntax.site.progress.v1', 'old')
  vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => { throw Error('blocked') })
  expect(applySyntaxBackup({})).toBe(false)
  expect(localStorage.getItem('syntax.site.progress.v1')).toBe('old')
})

it('keeps similarly named keys outside both halves of restore', () => {
  localStorage.setItem('syntaxHighlight', 'keep')
  expect(applySyntaxBackup({ 'syntax-flow-added:a': 'copy' })).toBe(true)
  expect(localStorage.getItem('syntaxHighlight')).toBe('keep')
  expect(parseSyntaxBackup('{"version":1,"data":{"syntaxHighlight":"new","syntax.a":"1"}}')?.data).toEqual({ 'syntax.a': '1' })
  expect(parseSyntaxBackup('{"version":1,"data":{"other":"new"}}')).toBeNull()
})

it('refuses an invalid map before touching the device', () => {
  localStorage.setItem('syntax.site.progress.v1', 'old')
  const remove = vi.spyOn(Storage.prototype, 'removeItem')
  expect(applySyntaxBackup({ unrelated: 'x' })).toBe(false)
  expect(remove).not.toHaveBeenCalled()
})
