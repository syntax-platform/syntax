import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SiteCourse } from '../courses'
import { writeLessonDraftInState } from '../courses/courseStateStore'
import type { LessonDoorRun } from '../shell/lessonDoor'
import { useLessonAhead } from '../shell/lessonAhead'
import { Unopened, useLessonsBehind } from './lessonsBehind'

let run: LessonDoorRun | null = null
let quiet: Array<() => void> = []
vi.mock('../ui/ready', async load => ({ ...await load<object>(), STAYS_LAID_OUT: true, MAKES_AHEAD: true }))
vi.mock('../shell/lessonDoor', () => ({ useLessonDoorRun: () => run }))
vi.mock('../frame/routePreload', () => ({ pageFiles: () => null }))
const read: string[] = []
vi.mock('../course/readAhead', () => ({ readAhead: async (page: { id: string }) => { read.push(page.id) } }))
vi.mock('../core/whenIdle', () => ({
  whenIdle: (job: () => void) => {
    quiet.push(job)
    return () => { quiet = quiet.filter(other => other !== job) }
  },
}))

const page = (id: string, kind = 'text') => ({ id, kind, input: {} })
const course = { id: 'c', lessons: [{ id: 'one', pages: [page('a')] }, { id: 'two', pages: [page('b')] }, { id: 'planet', pages: [page('p', 'drive-rover')] }] } as unknown as SiteCourse
const pathOf = (lesson: string) => `/course/c/lesson/${lesson}`
const draw = (path: string) => ({ key: path, page: path, course, lessonId: path.split('/').at(-1)! })

async function whenQuiet() {
  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  for (let i = 0; quiet.length && i < 20; i++) await act(async () => {
    quiet.shift()!()
    await vi.dynamicImportSettled()
  })
}

function open(lesson: string | null, start = '/library') {
  return renderHook(({ lesson, at }: { lesson: string | null; at: string }) => {
    useLessonAhead('c', lesson)
    return useLessonsBehind(at, true, draw)
  }, { initialProps: { lesson, at: start } })
}
const doorTo = (path: string) => ({ id: 7, way: 'in', path }) as LessonDoorRun
const pictures = () => act(async () => { await vi.advanceTimersByTimeAsync(100) })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  run = null
  quiet = []
  read.length = 0
  localStorage.clear()
  vi.useRealTimers()
})

it('shows the lesson that stood ready when it is pressed', async () => {
  const seen = open('one')
  expect(seen.result.current).toEqual([])
  await whenQuiet()
  const [ahead] = seen.result.current
  expect(ahead).toMatchObject({ key: pathOf('one'), on: false, coming: false, opened: false })
  run = doorTo(pathOf('one'))
  seen.rerender({ lesson: 'one', at: '/library' })
  await pictures()
  expect(seen.result.current).toMatchObject([{ id: ahead!.id, coming: true, on: false }])
  seen.rerender({ lesson: null, at: pathOf('one') })
  expect(seen.result.current).toMatchObject([{ id: ahead!.id, on: true }])
})

it('makes it again when its saved place changed meanwhile', async () => {
  const seen = open('one')
  await whenQuiet()
  const [ahead] = seen.result.current
  writeLessonDraftInState('c', 'one', { version: 2 })
  run = doorTo(pathOf('one'))
  seen.rerender({ lesson: 'one', at: '/library' })
  await pictures()
  expect(seen.result.current).toHaveLength(1)
  expect(seen.result.current[0]!.id).not.toBe(ahead!.id)
})

it('is used by an address that opens it without a door too', async () => {
  const seen = open('one')
  await whenQuiet()
  const [ahead] = seen.result.current
  seen.rerender({ lesson: null, at: pathOf('one') })
  expect(seen.result.current).toMatchObject([{ id: ahead!.id, on: true }])
})

it('is read a page at a time, each in a quiet moment of its own, before it is made', async () => {
  const seen = open('one')
  await whenQuiet()
  expect(read).toEqual(['a'])
  expect(seen.result.current).toHaveLength(1)
})

it('keeps the one Home leads to while the page over it leads to none', async () => {
  const seen = renderHook(({ lesson }: { lesson: string | null }) => {
    useLessonAhead('c', 'one', 'home')
    useLessonAhead('c', lesson)
    return useLessonsBehind('/community', true, draw)
  }, { initialProps: { lesson: null as string | null } })
  await whenQuiet()
  const [home] = seen.result.current
  expect(home).toMatchObject({ key: pathOf('one') })
  await whenQuiet()
  expect(seen.result.current).toMatchObject([{ id: home!.id }])
  seen.rerender({ lesson: 'two' })
  await whenQuiet()
  expect(seen.result.current).toMatchObject([{ key: pathOf('two') }])
})

it('is not begun while the page that leads to it still comes in', async () => {
  open('one')
  await act(async () => { await vi.advanceTimersByTimeAsync(900) })
  expect(quiet).toEqual([])
  await act(async () => { await vi.advanceTimersByTimeAsync(100) })
  expect(quiet).toHaveLength(1)
})

it('is let go once its course is closed, and replaced when the next one is another', async () => {
  const seen = open('one')
  await whenQuiet()
  seen.rerender({ lesson: 'two', at: '/library' })
  await whenQuiet()
  expect(seen.result.current.map(lesson => lesson.key)).toEqual([pathOf('two')])
  seen.rerender({ lesson: null, at: '/library' })
  await whenQuiet()
  expect(seen.result.current).toEqual([])
})

it('starts no planet that nobody opened', async () => {
  const seen = open('planet')
  await whenQuiet()
  expect(seen.result.current).toEqual([])
})

it('keeps the lesson being left on screen while the next one comes', async () => {
  run = doorTo(pathOf('one'))
  const seen = open(null)
  await pictures()
  seen.rerender({ lesson: null, at: pathOf('one') })
  run = { ...doorTo(pathOf('two')), id: 8 }
  seen.rerender({ lesson: null, at: pathOf('one') })
  await pictures()
  expect(seen.result.current).toMatchObject([{ key: pathOf('one'), on: true }, { key: pathOf('two'), on: false, coming: true }])
})

it('leaves a lesson where it is when it was opened before it could be made out of sight', async () => {
  run = doorTo(pathOf('one'))
  const seen = open(null)
  seen.rerender({ lesson: null, at: pathOf('one') })
  await pictures()
  expect(seen.result.current).toMatchObject([{ key: pathOf('one'), on: false }])
})

it('says that a lesson is broken only to whoever opens it', () => {
  const Broken = () => { throw new Error('broken') }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const dropped = vi.fn()
  render(<><p>Library</p><Unopened opened={false} onBroken={dropped}><Broken /></Unopened></>)
  expect(screen.getByText('Library')).toBeTruthy()
  expect(dropped).toHaveBeenCalled()
  expect(() => render(<Unopened opened onBroken={dropped}><Broken /></Unopened>)).toThrow('broken')
})
