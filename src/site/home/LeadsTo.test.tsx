import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useLessonWanted } from '../shell/lessonAhead'
import { openHome } from '../shell/place'
import { LeadsTo } from './LeadsTo'

vi.mock('../core/whenIdle', async load => ({ ...await load<object>(), whenIdle: (job: () => void) => { queueMicrotask(job); return () => {} } }))
vi.mock('../ui/ready', async load => ({ ...await load<object>(), MAKES_AHEAD: true }))

let wanted: string | null = null
function Wanted() {
  wanted = useLessonWanted('home')
  return null
}

afterEach(() => {
  openHome(false)
  cleanup()
})

it("asks for Home's lesson once Home is open, and keeps it when Home is closed again", async () => {
  openHome(false)
  await act(async () => { render(<><LeadsTo courseId="c" lessonId="one" /><Wanted /></>) })
  expect(wanted).toBeNull()
  await act(async () => openHome(true))
  expect(wanted).toBe('/course/c/lesson/one')
  await act(async () => openHome(false))
  expect(wanted).toBe('/course/c/lesson/one')
})
