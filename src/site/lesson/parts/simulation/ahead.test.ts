import { afterEach, expect, it } from 'vitest'
import type { PageDoc, SimulationInput } from '@syntax-platform/course'
import { addressOf, fetchSimulations } from './ahead'

const glass: SimulationInput = { prompt: 'Aim the laser.', name: 'bending-light', screen: 'intro', set: { angle: 30 }, steps: ['Drag the laser.'], goal: { angle: 45 } }
const prism: SimulationInput = { prompt: 'Split the light.', name: 'bending-light', screen: 'prisms', steps: ['Turn the prism.'], goal: { placed: 1 } }
const page = (id: string, input: SimulationInput): PageDoc => ({ id, kind: 'science-simulation', input })
const frames = () => [...document.querySelectorAll('iframe')]
const arrive = () => frames()[0]!.dispatchEvent(new Event('load'))

afterEach(() => frames().forEach(frame => frame.remove()))

it('gets each simulation once and one at a time, in a frame that can run nothing', () => {
  const stop = fetchSimulations([page('a', glass), page('b', { ...glass, set: { angle: 60 } }), page('c', prism)])
  expect(frames()).toHaveLength(1)
  expect(frames()[0]!.getAttribute('sandbox')).toBe('')
  // The page itself asks for the same file, and only what the lesson sets differs.
  expect(addressOf(glass).startsWith(`${frames()[0]!.getAttribute('src')}#`)).toBe(true)
  arrive()
  expect(frames().map(frame => frame.getAttribute('src'))).toEqual([expect.stringContaining('screens=2')])
  arrive()
  expect(frames()).toHaveLength(0)
  fetchSimulations([page('a', glass)])
  expect(frames()).toHaveLength(0)
  stop()
})
