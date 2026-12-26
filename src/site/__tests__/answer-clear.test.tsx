import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { fillsLesson, renderPage } from '../course/pages'
import { showAnswers } from '../lesson/screen/moves'

vi.mock('../core/theme/reducedMotion', () => ({ prefersReducedMotion: () => true }))

/** Pages that are read, or that stand still when the reply comes. A rover's planet stays in sight, where its drive ends.
 *  One that fills the lesson has its reply in itself. */
const READ = new Set(['text', 'passage', 'read-code', 'explain-program', 'drive-rover'])

describe('what was answered, once the reply covers it', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it.each(siteCourseKinds.names().filter(kind => !READ.has(kind) && !fillsLesson(kind)))('%s comes clear of the reply', kind => {
    const page = { id: 'q', kind, input: structuredClone(siteCourseKinds.get(kind)!.example) } as PageDoc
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
  function scrolled(html: string, places: Record<string, [top: number, bottom: number]>) {
    const { container } = render(<div dangerouslySetInnerHTML={{ __html: html }} />)
    const stage = document.createElement('div')
    const placeOf = (one: Element): [number, number] => (one === stage ? [0, 400] : Object.entries(places).find(([part]) => one.matches(part))?.[1] ?? [0, 0])
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { const [top, bottom] = placeOf(this); return { top, bottom } as DOMRect })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { const [top, bottom] = placeOf(this); return bottom - top })
    showAnswers(stage, container, false)
    return stage.scrollTop
  }
  const gaps = '<div class="sx-gaps"><div class="sx-part"><button class="sx-space"></button></div><div class="sx-code-room"></div></div>'
  const circuit = '<div class="sx-circuit"><button class="sx-circuit-switch"></button><div class="sx-circuit-lamp"></div></div>'

  it('shows the title and the first line of what a program prints, and not all of a long output', () => {
    expect(scrolled(gaps, { '.sx-space': [200, 230], '.sx-part': [100, 250], '.sx-code-room': [360, 900] })).toBe(44)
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
  it('does not move a page that shows all of it', () => {
    expect(scrolled(gaps, { '.sx-space': [100, 130], '.sx-part': [90, 150], '.sx-code-room': [200, 390] })).toBe(0)
  })
})
