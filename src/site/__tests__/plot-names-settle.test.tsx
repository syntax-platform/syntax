import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { siteLessonTypes } from '../course/lessonTypes'
import { PlotPage } from '../lesson/parts/plot/PlotPage'

let size = { width: 0, height: 0 }
let resized = () => {}
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(heard: () => void) { resized = heard }
    observe() {}
    disconnect() {}
  })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => size.width)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => size.height)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

/** Where the names stand once the sheet has had each of these sizes in turn. */
function namesAfter(...sizes: [number, number][]) {
  const [first, ...rest] = sizes.map(([width, height]) => ({ width, height }))
  size = first!
  const { container, unmount } = render(<PlotPage raw={siteLessonTypes.get('plot')!.example} context={{ answer: { evaluation: 'unsubmitted' }, setAnswer: () => {} }} />)
  for (const next of rest) act(() => { size = next; resized() })
  const names = [...container.querySelectorAll('.sx-plot-labels text')].map(name => [name.textContent, name.getAttribute('x'), name.getAttribute('y'), name.getAttribute('text-anchor')])
  unmount()
  return names
}

it('puts a name where the settled graph has the best place for it, whatever sizes were tried before', () => {
  const settled = namesAfter([720, 540])
  expect(settled.length).toBeGreaterThan(0)
  for (const height of [160, 200, 240, 280, 320, 360, 400, 440, 480]) expect(namesAfter([720, height], [720, 540]), `after ${height}`).toEqual(settled)
})
