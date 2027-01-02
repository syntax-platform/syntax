import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { planeNames, plotInput } from '@syntax-platform/course'
import { Plot } from './PlotPage'

afterEach(cleanup)

const graph = {
  prompt: 'Where do they meet?',
  x: { min: 0, max: 8 }, y: { min: 0, max: 8 },
  curves: [{ name: 'f', formula: 'x + 1', label: 'Ana', color: 'blue' }, { name: 'g', formula: 'm*x', label: 'Ben', color: 'orange' }],
  points: [{ name: 'A', x: 1, y: 2, drag: 'none', label: 'A' }, { name: 'P', x: 4, y: 3, label: 'P' }],
  sliders: [{ name: 'm', label: 'speed', min: 0, max: 3, step: 1, start: 2 }],
  shapes: [{ shape: 'segment', of: [[1, 1], [3, 1]], label: 'run' }],
  goal: { all: [{ value: 'P.x', equals: 2 }], say: 'They meet at 2.' },
}
const draw = (raw: unknown, picks?: { says: string; onPick: () => void }[]) => {
  const input = plotInput.parse(raw)
  render(<Plot input={input} picks={picks} context={{ answer: { evaluation: 'unsubmitted' }, setAnswer: () => {} } as never} />)
  return { named: [...document.querySelectorAll<HTMLElement>('[data-part]')].map(one => one.dataset.part!), names: planeNames(input) }
}

it('says of everything on a graph what the help calls it, once', () => {
  const { named, names } = draw(graph)
  const all = [...names.curves, ...names.points, ...names.sliders, ...names.shapes, names.across, names.up].filter(name => name !== null)
  expect(all).toHaveLength(8)
  expect([...named].sort()).toEqual([...all].sort())
})

it('gives no name to a point to choose that the learner sees none on', () => {
  const points = [{ name: 'P0', x: 1, y: 2, drag: 'none' }, { name: 'P1', x: 4, y: 3, drag: 'none', label: 'B' }]
  const { named } = draw({ ...graph, curves: graph.curves.slice(0, 1), sliders: [], shapes: [], points, goal: undefined }, points.map(({ name }) => ({ says: name, onPick: () => {} })))
  expect(named).toContain('B')
  expect(named).not.toContain('P0')
})
