import { readdirSync, readFileSync } from 'node:fs'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { plotInput, type CourseDoc } from '@syntax-platform/course'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { PlotPage } from '../lesson/parts/plot/PlotPage'

// What is drawn is then where the sliders are, with no springs to wait for.
vi.mock('../core/theme/reducedMotion', async real => ({ ...await real<object>(), prefersReducedMotion: vi.fn(() => true) }))

const pages = readdirSync('courses').filter(file => file.endsWith('.syntax')).flatMap(file => {
  const read = JSON.parse(readFileSync(`courses/${file}`, 'utf8')) as CourseDoc & { course?: CourseDoc }
  return (read.course ?? read).lessons.flatMap(lesson => lesson.pages).filter(({ kind, input }) => kind === 'plot' && plotInput.parse(input).curves.some(curve => curve.label))
})
/** What stands over the plane, and so how low the plane is. */
const over = () => document.querySelector('.sx-plot-over')?.textContent ?? ''

describe('the names of curves in our own courses', () => {
  beforeEach(() => {
    vi.mocked(prefersReducedMotion).mockReturnValue(true)
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    // The sheet of a graph on a phone.
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(330)
  })
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('has pages to try', () => expect(pages.length).toBeGreaterThan(5))

  it.each(pages.map(page => [page.id, page] as const))('%s keeps its plane where it is while its sliders move', (_, page) => {
    const { sliders } = plotInput.parse(page.input)
    // Without the word "slider" some are worked on the curve itself, and jsdom has no place to drag it to.
    const raw = { ...(page.input as object), hint: 'Move each slider.' }
    const at = (values?: Record<string, number>) => <PlotPage raw={raw} context={{ answer: { value: values, evaluation: 'unsubmitted' }, setAnswer: () => {} }} />
    const start = Object.fromEntries(sliders.map(({ name, start }) => [name, start]))
    const points = Object.fromEntries(plotInput.parse(page.input).points.flatMap(({ name, x, y }) => [[`${name}.x`, x], [`${name}.y`, y]]))
    const { rerender } = render(at({ ...start, ...points }))
    const first = over()
    for (const { name, min, max, step } of sliders) for (let i = 0; i <= 20; i += 1) {
      rerender(at({ ...start, ...points, [name]: Math.min(max, min + Math.round((i / 20) * (max - min) / step) * step) }))
      expect(over(), `${name}, part ${i} of 20`).toBe(first)
    }
  })
})
