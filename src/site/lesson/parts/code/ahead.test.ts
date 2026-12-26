import type { PageDoc } from '@syntax-platform/course'
import { rulesOf } from '@syntax-platform/course/languages'
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchCode } from './ahead'
import { fetchWay, warmUp } from './runner'

vi.mock('./runner', () => ({ fetchWay: vi.fn(), warmUp: vi.fn() }))
beforeEach(() => { vi.mocked(warmUp).mockClear() })

const pages = (language: 'python' | 'java') => [{ id: 'p', kind: 'workspace', input: rulesOf(language).example }] as unknown as PageDoc[]

it('starts a small language before its lesson is opened, and a large one only in its own lesson', async () => {
  // One at a time: of two imports at once, vitest gives the second the real file.
  fetchCode({ later: pages('python') })
  await vi.waitFor(() => expect(warmUp).toHaveBeenCalledWith('python'))
  fetchCode({ later: pages('java') })
  await vi.waitFor(() => expect(fetchWay).toHaveBeenCalledWith('java'))
  expect(warmUp).not.toHaveBeenCalledWith('java')
  fetchCode({ open: pages('java') })
  await vi.waitFor(() => expect(warmUp).toHaveBeenCalledWith('java'))
})
