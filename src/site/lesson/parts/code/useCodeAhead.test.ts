import { renderHook } from '@testing-library/react'
import { rulesOf } from '@syntax-platform/course/languages'
import { expect, it, vi } from 'vitest'
import type { SiteCourse } from '../../../courses'
import { warmUpWork } from './runner'
import { useCodeOfOpen } from './useCodeAhead'

vi.mock('./runner', () => ({ warmUpWork: vi.fn() }))

it('starts the language of the lesson that is opened, and nothing for a lesson without code', async () => {
  const course = { lessons: [{ id: 'talk', pages: [{ id: 'p', kind: 'text', input: {} }] }, { id: 'java', pages: [{ id: 'q', kind: 'workspace', input: rulesOf('java').example }] }] } as unknown as SiteCourse
  const { rerender } = renderHook(({ id }) => useCodeOfOpen(course, id), { initialProps: { id: 'talk' } })
  await new Promise(resolve => setTimeout(resolve, 50))
  expect(warmUpWork).not.toHaveBeenCalled()
  rerender({ id: 'java' })
  await vi.waitFor(() => expect(warmUpWork).toHaveBeenCalledExactlyOnceWith(rulesOf('java').example))
})
