import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { ChangeAndSeePage } from '../lesson/parts/change-and-see/ChangeAndSee'

const HEIGHT = 98
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(280)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const page = {
  id: 'one', kind: 'change-and-see', input: {
    prompt: 'Set the matches so that about 12 losses are expected.', goal: 'losses = 12',
    controls: [{ name: 'games', label: 'Matches', min: 10, max: 100, step: 10 }],
    results: [{ name: 'wins', label: 'Wins', formula: 'games * 70 / 100' }, { name: 'losses', label: 'Losses', formula: 'games * 30 / 100' }],
  },
} as PageDoc

const spinner = {
  id: 'two', kind: 'change-and-see', input: {
    prompt: 'Make the chance of losing exactly 30%.', goal: 'lose = 30',
    controls: [{ name: 'green', label: 'Green parts', min: 0, max: 10 }],
    results: [{ name: 'win', label: 'Winning', formula: 'green * 10', unit: '%' }, { name: 'lose', label: 'Losing', formula: '100 - green * 10', unit: '%' }],
  },
} as PageDoc

it('leaves out a number that the goal would touch', () => {
  const { container } = render(<ChangeAndSeePage page={spinner} context={{ answer: { evaluation: 'unsubmitted' }, setAnswer: () => {} }} />)
  expect([...container.querySelectorAll('.sx-edge span')].map(one => one.textContent)).toEqual(['0%', '100%', '150%', '30%'])
})

it.each([10, 20, 30, 40, 100])('keeps the numbers of a low chart clear of each other at %i matches', games => {
  const { container } = render(<ChangeAndSeePage page={page} context={{ answer: { value: { games }, evaluation: 'unsubmitted' }, setAnswer: () => {} }} />)
  const apart = (places: number[]) => Math.min(...places.sort((a, b) => a - b).slice(1).map((place, i) => (place - places[i]!) * HEIGHT))
  const side = [...container.querySelectorAll<HTMLElement>('.sx-edge span')]
  expect(side.map(one => one.textContent)).toEqual(expect.arrayContaining(['0', '12']))
  expect(apart(side.map(one => Number(one.style.getPropertyValue('--p'))))).toBeGreaterThanOrEqual(13)
  const values = [...container.querySelectorAll<HTMLElement>('.sx-dot-says')].map(one => -parseFloat(one.style.transform.slice(11)) / 100)
  expect(values).toHaveLength(2)
  expect(apart(values)).toBeGreaterThanOrEqual(19.9)
})
