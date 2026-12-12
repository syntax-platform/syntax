import { expect, it } from 'vitest'
import { maskNote, routeContext } from '../core/dev/reports/context'
import { isReport } from '../core/dev/reports/reportFormat'

it('retains problem words and replaces names, emails and addresses', () => {
  expect(maskNote('Alex Smith page jumps alex@example.invalid https://example.invalid/?private')).toBe('* * page jumps * *')
  expect(routeContext('#/private?token=secret')).toEqual({ page: 'other', course: 0, lesson: 0 })
  const a = routeContext('#/course/private/lesson/first?token=secret')
  expect(a).toEqual(routeContext('#/course/private/lesson/first'))
  expect(a.page).toBe('lesson')
  expect(a.lesson).not.toBe(routeContext('#/course/private/lesson/second').lesson)
  expect(JSON.stringify(a)).not.toMatch(/private|first|secret/)
})

it('rejects malformed offline entries before retrying them', () => {
  for (const bad of [null, [], {}, { frames: [null] }, { note: 'private', lines: [] }]) expect(isReport(bad)).toBe(false)
})
