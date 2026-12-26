import { beforeEach, expect, it, vi } from 'vitest'
import { keepLaidOut } from './Ready'

const quiet = vi.hoisted(() => ({ jobs: [] as (() => void)[] }))
vi.mock('../../core/whenIdle', () => ({
  whenIdle: (run: () => void) => {
    quiet.jobs.push(run)
    return () => { quiet.jobs = quiet.jobs.filter(job => job !== run) }
  },
}))

const quietMoment = () => quiet.jobs.splice(0).forEach(run => run())
const heard = () => new Promise(resolve => setTimeout(resolve))

beforeEach(() => { quiet.jobs = [] })

/** A part that says when it is laid out. */
function part(name: string, laid: string[]) {
  const el = document.createElement('div')
  Object.defineProperty(el, 'offsetHeight', { get: () => laid.push(name) })
  return el
}

it('lays out what is out of sight again once something in it has changed', async () => {
  const laid: string[] = []
  const page = document.createElement('div')
  page.append(part('page', laid))
  const stop = keepLaidOut(page, () => [...page.children])
  quietMoment()
  expect(laid).toHaveLength(1)

  // A list that arrives late, in two goes, is one job.
  page.firstElementChild!.append(document.createElement('li'))
  await heard()
  page.firstElementChild!.append(document.createElement('li'))
  await heard()
  expect(quiet.jobs).toHaveLength(1)
  quietMoment()
  expect(laid).toHaveLength(2)

  stop()
  page.append(document.createElement('p'))
  await heard()
  expect(quiet.jobs).toHaveLength(0)
})

it('gives each part a quiet moment of its own, and starts again when something changes in between', async () => {
  const laid: string[] = []
  const done = vi.fn()
  const page = document.createElement('div')
  page.append(part('one', laid), part('two', laid))
  keepLaidOut(page, () => [...page.children], 'then', done)
  quietMoment()
  expect(laid).toEqual(['one'])

  page.append(part('three', laid))
  await heard()
  for (let i = 0; i < 2; i += 1) quietMoment()
  expect(done).not.toHaveBeenCalled()
  quietMoment()
  expect(laid).toEqual(['one', 'one', 'two', 'three'])
  expect(done).toHaveBeenCalledTimes(1)
  expect(quiet.jobs).toHaveLength(0)
})

it('lays it out again once a font has come in, until it is let go', () => {
  const fonts = new EventTarget()
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })
  const laid: string[] = []
  const page = document.createElement('div')
  page.append(part('page', laid))
  const stop = keepLaidOut(page, () => [...page.children])
  quietMoment()
  fonts.dispatchEvent(new Event('loadingdone'))
  quietMoment()
  expect(laid).toHaveLength(2)

  stop()
  fonts.dispatchEvent(new Event('loadingdone'))
  expect(quiet.jobs).toHaveLength(0)
  Reflect.deleteProperty(document, 'fonts')
})

it('stands what never ends still while it is out of sight, and lets it go on from there', () => {
  const animation = (iterations: number, playbackRate = 1) => ({ playbackRate, effect: { getComputedTiming: () => ({ iterations }) } })
  const [loop, slow, once] = [animation(Infinity), animation(Infinity, 0.5), animation(1)]
  const page = document.createElement('div')
  page.append(part('page', []))
  page.getAnimations = () => [loop, slow, once] as unknown as Animation[]
  const stop = keepLaidOut(page, () => [...page.children])
  quietMoment()
  expect([loop, slow, once].map(({ playbackRate }) => playbackRate)).toEqual([0, 0, 1])
  stop()
  expect([loop, slow, once].map(({ playbackRate }) => playbackRate)).toEqual([1, 0.5, 1])
})
