import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../../courses/fromDoc'
import { LessonScreen } from './LessonScreen'

const pages = (count: number) => Array.from({ length: count }, (_, i) => ({
  id: `p${i + 1}`, kind: 'choose-one', input: { prompt: `Question ${i + 1}?`, choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' },
}))
const WIDE = 230
const glides = vi.fn()
let calm = false

function open(count: number) {
  const onClose = vi.fn()
  const course = withDoc({
    id: 'phone', name: 'Phone', subject: 'Math', author: 'Syntax', quietLine: 'A line.', cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
    lessons: [{ id: 'one', name: 'One', pages: pages(count) }],
    progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
  })
  render(<LessonScreen course={course} lessonId="one" lessonName="One" onNavigate={() => {}} onClose={onClose} />)
  return onClose
}
const bar = () => document.querySelector<HTMLElement>('.sx-lesson-bar')!
const row = () => screen.getByTestId('lesson-page-bar')
async function answer() {
  fireEvent.click(document.querySelector('[data-stand=here] .sx-page-choice')!)
  fireEvent.click(screen.getByTestId('lesson-action'))
  await waitFor(() => expect(document.querySelector('[data-verdict=right]')).toBeTruthy())
  await act(async () => { fireEvent.click(screen.getByTestId('lesson-action')) })
}
const hold = (how: 'phone' | 'computer') => vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('reduced-motion') ? calm : how === 'phone' && query.includes('max-width: 639px'), media: query, addEventListener: () => {}, removeEventListener: () => {},
}))

beforeEach(() => {
  calm = false
  vi.stubGlobal('ResizeObserver', undefined)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(WIDE)
  Object.defineProperty(Element.prototype, 'scrollTo', { configurable: true, value: glides })
})
afterEach(() => { cleanup(); localStorage.clear(); glides.mockReset(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('The way back', () => {
  it('stands at the top, keeps its place when there is none, and is not the key that leaves', async () => {
    hold('phone')
    const onClose = open(3)
    expect(bar().querySelector('.sx-lesson-back')).toBeTruthy()
    expect(screen.queryByTestId('lesson-back')).toBeNull()
    await answer()
    expect(document.querySelector('[data-stand=here]')!.textContent).toContain('Question 2?')
    expect(document.querySelector('.sx-lesson-shelf [data-testid=lesson-back]')).toBeNull()
    await act(async () => { fireEvent.click(within(bar()).getByTestId('lesson-back')) })
    expect(document.querySelector('[data-stand=here]')!.textContent).toContain('Question 1?')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.queryByTestId('lesson-back')).toBeNull()
    fireEvent.click(screen.getByTestId('lesson-leave'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('is in the same place on a computer', async () => {
    hold('computer')
    open(3)
    await answer()
    expect(within(bar()).getByTestId('lesson-back')).toBeTruthy()
    expect(document.querySelector('.sx-lesson-shelf [data-testid=lesson-back]')).toBeNull()
  })
})

describe('The pages of a lesson on a phone', () => {
  it('are seen all at once while there are few', () => {
    hold('phone')
    open(6)
    expect(row().dataset.size).not.toBe('scrolls')
  })

  it('keep their size and glide to the page that is read when there are many', async () => {
    hold('phone')
    open(30)
    expect(row().dataset.size).toBe('scrolls')
    expect(row().querySelectorAll('.sx-key-piece')).toHaveLength(30)
    expect(glides).not.toHaveBeenCalled()
    await answer()
    expect(glides).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'smooth' }))
  })

  it('are there at once for who wants no movement', async () => {
    calm = true
    hold('phone')
    open(30)
    await answer()
    expect(glides).not.toHaveBeenCalled()
  })

  it('are one bar on a computer', () => {
    hold('computer')
    open(30)
    expect(row().dataset.size).toBe('bar')
  })
})

describe('a page that goes on under what is seen', () => {
  let tells: ((seen: { isIntersecting: boolean }[]) => void) | null = null
  const goes = vi.fn()
  beforeEach(() => {
    tells = null
    goes.mockClear()
    vi.stubGlobal('IntersectionObserver', class { constructor(tell: typeof tells) { tells = tell } observe() {} disconnect() {} })
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400)
    Object.defineProperty(Element.prototype, 'scrollBy', { configurable: true, value: goes })
  })
  const seen = (isIntersecting: boolean) => act(() => tells?.([{ isIntersecting }]))

  it('has an arrow down on a phone, until its foot is in sight', () => {
    hold('phone')
    open(2)
    expect(screen.queryByTestId('lesson-down')).toBeNull()
    seen(false)
    fireEvent.click(screen.getByRole('button', { name: 'Go Down' }))
    expect(goes).toHaveBeenCalledWith({ top: 300, behavior: 'smooth' })
    seen(true)
    expect(screen.queryByTestId('lesson-down')).toBeNull()
  })

  it('goes there at once with reduced motion', () => {
    calm = true
    hold('phone')
    open(2)
    seen(false)
    fireEvent.click(screen.getByTestId('lesson-down'))
    expect(goes).toHaveBeenCalledWith({ top: 300, behavior: 'auto' })
  })

  it('has none on a computer', () => {
    hold('computer')
    open(2)
    seen(false)
    expect(screen.queryByTestId('lesson-down')).toBeNull()
  })
})
