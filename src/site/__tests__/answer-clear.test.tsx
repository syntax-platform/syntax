import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { siteLessonTypes } from '../course/lessonTypes'
import { fillsLesson, renderPage } from '../course/pages'
import { showAnswers } from '../lesson/screen/moves'
import { setLabEnabled } from '../core/labs'

vi.mock('../core/theme/reducedMotion', () => ({ prefersReducedMotion: () => true }))

/** Pages that are read, or that stand still when the reply comes. A rover's planet stays in sight, where its drive ends.
 *  A simulation is as tall as the room there is. One that fills the lesson has its reply in itself. */
const READ = new Set(['introduction', 'text', 'passage', 'read-code', 'explain-program', 'drive-rover', 'maths-simulation', 'science-simulation'])

describe('what was answered, once the reply covers it', () => {
  beforeEach(() => { setLabEnabled('planProblems', true) })
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it.each(siteLessonTypes.names().filter(kind => !READ.has(kind) && !fillsLesson(kind)))('%s comes clear of the reply', kind => {
    const page = { id: 'q', kind, input: structuredClone(siteLessonTypes.get(kind)!.example) } as PageDoc
    const { container } = render(<div>{renderPage(page, { answer: { evaluation: 'unsubmitted' }, setAnswer() {} })}</div>)
    const stage = document.createElement('div')
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { return (this === stage ? { top: 0, bottom: 400 } : { top: 300, bottom: 500 }) as DOMRect })
    showAnswers(stage, container, false)
    expect(stage.scrollTop).toBeGreaterThanOrEqual(100)
  })
})

describe('what an answer led to', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  /** How far a page scrolls for its reply, which leaves 0 to 400 of the stage. Each part stands where it is said to. */
  function scrolled(html: string, places: Record<string, [top: number, bottom: number]>, from = 0) {
    const { container } = render(<div dangerouslySetInnerHTML={{ __html: html }} />)
    const stage = document.createElement('div')
    stage.scrollTop = from
    const placeOf = (one: Element): [number, number] => (one === stage ? [0, 400] : Object.entries(places).find(([part]) => one.matches(part))?.[1] ?? [0, 0])
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { const [top, bottom] = placeOf(this); return { top, bottom } as DOMRect })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { const [top, bottom] = placeOf(this); return bottom - top })
    showAnswers(stage, container, false)
    return stage.scrollTop
  }
  const gaps = '<div class="sx-gaps"><div class="sx-part"><button class="sx-space"></button></div><div class="sx-code-room"></div></div>'
  const circuit = '<div class="sx-circuit"><button class="sx-circuit-switch"></button><div class="sx-circuit-lamp"></div></div>'

  it('shows the title and the first line of what a program prints, and not all of a long output', () => {
    expect(scrolled(gaps, { '.sx-space': [200, 230], '.sx-part': [100, 250], '.sx-code-room': [360, 900] })).toBe(60)
  })
  it('shows what lines in the right order print, and leaves the question alone while they are wrong', () => {
    const order = (done: string) => `<div class="sx-order"><ol ${done}><li class="sx-order-item"></li></ol><div class="sx-code-room"></div></div>`
    const places: Record<string, [number, number]> = { '.sx-order-item': [200, 250], '.sx-code-room': [360, 460] }
    expect(scrolled(order('data-done'), places)).toBe(60)
    expect(scrolled(order(''), places)).toBe(0)
  })
  it('shows the lowest lamp', () => {
    expect(scrolled(circuit, { '.sx-circuit-switch': [200, 240], '.sx-circuit-lamp': [380, 450] })).toBe(50)
  })
  it.each([
    ['gap', gaps, { '.sx-space': [30, 60], '.sx-part': [20, 80], '.sx-code-room': [500, 700] }],
    ['switch', circuit, { '.sx-circuit-switch': [30, 60], '.sx-circuit-lamp': [500, 600] }],
  ] as const)('keeps the first %s in sight, whatever is under it', (_, html, places) => {
    expect(scrolled(html, places as unknown as Record<string, [number, number]>)).toBe(22)
  })
  describe('the key that draws from the bowl', () => {
    const bowl = '<div class="sx-see-controls"><button class="sx-see-try"></button></div>'
    afterEach(() => { vi.unstubAllGlobals() })
    it.each([
      ['lies under the reply on a phone, and the sliders do not', true, 0, [420, 464], 20],
      ['is wholly covered again when a shorter reply shows a strip of it', true, 35, [380, 424], 15],
      ['is wholly seen where the page cannot go back so far', true, 0, [390, 434], 46],
      ['stays where it is while all of it is seen', true, 35, [300, 344], 35],
      ['is clear of the reply on a computer', false, 0, [420, 464], 76],
    ] as const)('%s', (_, phone, from, key, to) => {
      vi.stubGlobal('matchMedia', () => ({ matches: phone }))
      expect(scrolled(bowl, { '.sx-see-try': [...key], '.sx-see-controls': [200, key[1]] }, from)).toBe(to)
    })
  })
  describe('the wrong pair that the reply is about', () => {
    const pairs = '<div class="sx-part"><div class="sx-match-side" data-look="again"></div><div class="sx-match-side" data-look="again" data-aside="true"></div></div>'
    it.each([
      ['stays in sight, however much is under it', 0, [50, 120], [50, 900], 42],
      ['does not hold back a page with room for all of it', 0, [200, 260], [200, 450], 62],
      ['is brought back when it has gone off the top', 300, [-150, -80], [-150, 380], 142],
      ['is brought back no further than it has to be', 300, [-150, -80], [-150, 40], 142],
      ['does not move a page that shows all of it', 300, [100, 160], [100, 300], 300],
    ] as const)('%s', (_, from, told, all, to) => {
      expect(scrolled(pairs, { '.sx-match-side:not([data-aside])': [...told], '.sx-match-side': [all[1] - 60, all[1]], '.sx-part': [...all] }, from)).toBe(to)
    })
  })
  it('does not move a page that shows all of it', () => {
    expect(scrolled(gaps, { '.sx-space': [100, 130], '.sx-part': [90, 150], '.sx-code-room': [200, 390] })).toBe(0)
  })
})
