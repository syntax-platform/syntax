import type { PageDoc } from '@syntax-platform/course'
import { rulesOf } from '@syntax-platform/course/languages'
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchCode } from './ahead'
import { fetchWay, warmUpWork } from './runner'

vi.mock('./runner', () => ({ fetchWay: vi.fn(), warmUpWork: vi.fn() }))
beforeEach(() => { vi.mocked(warmUpWork).mockClear() })

const pages = (language: 'python' | 'java') => [{ id: 'p', kind: 'workspace', input: rulesOf(language).example }] as unknown as PageDoc[]

it('starts a small language before its lesson is opened, and a large one only in its own lesson', async () => {
  // One at a time: of two imports at once, vitest gives the second the real file.
  fetchCode({ later: pages('python') })
  await vi.waitFor(() => expect(warmUpWork).toHaveBeenCalledWith(rulesOf('python').example))
  fetchCode({ later: pages('java') })
  await vi.waitFor(() => expect(fetchWay).toHaveBeenCalledWith(rulesOf('java').example))
  expect(warmUpWork).not.toHaveBeenCalledWith(rulesOf('java').example)
  const libraries = { language: 'python', files: [{ name: 'main.py', code: 'import numpy' }] }
  fetchCode({ later: [{ id: 'q', kind: 'workspace', input: libraries }] as unknown as PageDoc[] })
  await vi.waitFor(() => expect(fetchWay).toHaveBeenCalledWith(libraries))
  expect(warmUpWork).not.toHaveBeenCalledWith(libraries)
  fetchCode({ open: pages('java') })
  await vi.waitFor(() => expect(warmUpWork).toHaveBeenCalledWith(rulesOf('java').example))
})
