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

it('lays out what is out of sight again once something in it has changed', async () => {
  const page = document.createElement('div')
  page.innerHTML = '<ul></ul>'
  const lay = vi.fn()
  const stop = keepLaidOut(page, lay)
  quietMoment()
  expect(lay).toHaveBeenCalledTimes(1)

  // A list that arrives late, in two goes, is one job.
  page.firstElementChild!.append(document.createElement('li'))
  await heard()
  page.firstElementChild!.append(document.createElement('li'))
  await heard()
  expect(quiet.jobs).toHaveLength(1)
  quietMoment()
  expect(lay).toHaveBeenCalledTimes(2)

  stop()
  page.append(document.createElement('p'))
  await heard()
  expect(quiet.jobs).toHaveLength(0)
})
