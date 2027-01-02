import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { DriveRoverInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { withDoc } from '../../../courses/fromDoc'
import { CourseRemakePage } from '../../../pages/CourseRemakePage'
import { DriveRoverPage } from './DriveRover'

const stage = vi.hoisted(() => ({ ready: null as null | ((life: object) => void), broken: null as null | ((error: Error) => void), set: [] as { driving: boolean; mood: string }[] }))
vi.mock('./stage/stage', () => ({ stageOf: () => new Promise((ok, no) => { stage.ready = ok; stage.broken = no }) }))
vi.mock('./stage/life', () => ({ lifeOf: () => ({ set: (now: { driving: boolean; mood: string }) => stage.set.push(now), nod() {}, size() {}, end() {} }) }))
vi.mock('../stage3d/sky', () => ({ skyArt: async () => [] }))
vi.mock('../stage3d/room', () => ({ roomArt: async () => ({}) }))

const input = { prompt: 'Drive.', roads: [[[0, 0], [2, 0]]], start: { at: [0, 0], faces: 'east' }, goals: [[1, 0]], code: '___', answers: ['forward()'] } as unknown as DriveRoverInput
const scrolled = vi.fn()
let check: (() => Promise<boolean> | null) | null = null
const context = (evaluation: string) => ({ answer: { evaluation, value: ['forward()'] }, beforeCheck: (work: typeof check) => { check = work } }) as unknown as PageContext

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(374)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
  Element.prototype.scrollIntoView = scrolled.mockClear()
  Object.assign(stage, { ready: null, broken: null, set: [] }); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
/** The parts of the planet are fetched, which no clock can hurry. */
const fetched = () => vi.waitFor(async () => { await act(async () => { await vi.advanceTimersByTimeAsync(5) }); expect(stage.ready).not.toBeNull() })
const flat = () => document.querySelector('.sx-rover-flat')
const ready = () => document.querySelector('.sx-rover-sheet[data-ready]')
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

it('shows the flat map from the first moment, and the planet over it however late it comes', async () => {
  render(<DriveRoverPage input={input} context={context('unsubmitted')} />)
  expect(flat()).not.toBeNull()
  await fetched()
  await wait(30000)
  expect(flat()).not.toBeNull()
  await act(async () => { stage.ready!({}) })
  expect(ready()).not.toBeNull()
  await wait(1000)
  expect(flat()).toBeNull()
})
it('drives on the flat map to the end when Check comes first, and only then shows the planet', async () => {
  const { rerender } = render(<DriveRoverPage input={input} context={context('unsubmitted')} />)
  await fetched()
  const over = vi.fn()
  await act(async () => { void check!()!.then(over) })
  await wait(200)
  await act(async () => { stage.ready!({}) })
  await wait(200)
  expect(over).not.toHaveBeenCalled()
  expect(ready()).toBeNull()
  expect(scrolled).toHaveBeenCalledTimes(1)
  expect(stage.set).toEqual([])
  await wait(6000)
  expect(over).toHaveBeenCalledWith(true)
  rerender(<DriveRoverPage input={input} context={context('correct')} />)
  await wait(1000)
  expect(ready()).not.toBeNull()
  expect(stage.set.every(now => !now.driving && now.mood === 'glad')).toBe(true)
})
it('keeps the flat map when the planet cannot come', async () => {
  render(<DriveRoverPage input={input} context={context('unsubmitted')} />)
  await fetched()
  await act(async () => { stage.broken!(new Error('no')) })
  await wait(20000)
  expect(flat()).not.toBeNull()
})
it('gives the next rover of a lesson another world, also when the course changed meanwhile', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('CSS', { escape: (value: string) => value })
  const course = (ids: string[]) => withDoc({
    id: 'rovers', name: 'Rovers', subject: 'Code', author: 'Syntax', quietLine: 'A line.', cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
    lessons: [{ id: 'one', name: 'One', pages: ids.map(id => ({ id, kind: 'drive-rover', input: { ...input, why: 'It drove.' } })) }],
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
  })
  const page = (ids: string[]) => <CourseRemakePage onBack={() => {}} courseId="rovers" lessonId="one" course={course(ids)} onNavigate={() => {}} />
  const sky = () => document.querySelector<HTMLElement>('[data-stand=here] .sx-rover-flat')!.dataset.sky
  const { rerender } = render(page(['first', 'second']))
  const before = sky()
  rerender(page(['second']))
  expect(sky()).toBe(before)
  fireEvent.click(document.querySelector('.sx-tiles-tray .sx-tile')!)
  await wait(400)
  fireEvent.click(screen.getByTestId('lesson-action'))
  await wait(100)
  fireEvent.click(screen.getByTestId('lesson-action'))
  await wait(100)
  expect(document.querySelector('[data-stand=here] .sx-lesson-page')).not.toBeNull()
  expect(sky()).toBeDefined()
  expect(sky()).not.toBe(before)
})
