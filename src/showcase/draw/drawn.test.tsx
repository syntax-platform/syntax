import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { DrawingFigure as Drawing, takeHoldKind, type PageDoc } from '@syntax-platform/course'
import { DrawingFigure } from '../../site/lesson/parts/drawing/DrawingView'
import { loadOf } from '../../site/lesson/parts/drawing/Blocks'
import { TakeHoldPage } from '../../site/lesson/parts/drawing/TakeHoldPage'
import type { PageAnswer } from '../../site/course/pageTypes'
import { GYM } from './gym'
import { WRITTEN } from './written'

beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(700); vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400) })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

const figureOf = (id: string) => Drawing.parse((GYM.pages.find(page => page.id === id)!.before![0] as { figure: unknown }).figure)
const show = (kindInput: unknown, answer: PageAnswer = { evaluation: 'unsubmitted' }) => {
  const input = takeHoldKind.input.parse(kindInput)
  const setAnswer = vi.fn()
  render(<TakeHoldPage page={{ id: 'p', kind: 'take-hold', input } as PageDoc} context={{ answer, setAnswer } as never} />)
  return setAnswer
}

test('the longer bar is the dearer one, for an answer larger than the picture', () => {
  const { container } = render(<DrawingFigure picture={figureOf('phone')} said={3} look="again" />)
  const [a, b] = [...container.querySelectorAll<HTMLElement>('.d-bar')].map(bar => Number(/inset\(0 ([\d.]+)px/.exec(bar.style.clipPath)?.[1] ?? 0))
  expect([...container.querySelectorAll('.d-barend')].map(end => end.textContent)).toEqual(['21', '15'])
  expect(a).toBeLessThan(b!)
})

test('nothing of an answer is seen before it is checked', () => {
  const { container } = render(<DrawingFigure picture={figureOf('three')} said={null} look="asking" />)
  expect(container.querySelectorAll('.d-block:not([data-hidden]) .d-drop')).toHaveLength(0)
  expect(container.textContent).not.toMatch(/NaN|undefined/)
})

test('arrow keys move what is held, and nothing is sent before', () => {
  const setAnswer = show(WRITTEN['w-beam'])
  expect(setAnswer).not.toHaveBeenCalled()
  const weight = screen.getByRole('slider', { name: 'The 2 kg weight' })
  fireEvent.keyDown(weight, { key: 'ArrowRight' })
  expect(setAnswer).toHaveBeenLastCalledWith({ value: { x: 3 }, evaluation: 'unsubmitted' })
})

test('what is held cannot be moved once it is right', () => {
  const setAnswer = show(WRITTEN['w-beam'], { evaluation: 'correct', value: { x: 6 } })
  fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
  expect(setAnswer).not.toHaveBeenCalled()
})

test.each(Object.entries(WRITTEN))('%s draws without a number that is none', (_, input) => {
  show(input)
  expect(document.body.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
})

test('a pile on a balance stands on end where that makes its blocks larger for a finger', () => {
  const sides = [[{ most: 10, across: 5 }], [{ most: 5, across: 5 }, { most: 1, across: 5 }]]
  const phone = loadOf(sides, 160, 310, 5)
  expect(phone.turned).toBe(true)
  expect(phone.cell).toBeGreaterThan(44)
  expect(loadOf(sides, 340, 280, 8).turned).toBe(false)
})

test('the ruler says the number a thing truly stands at', () => {
  show(WRITTEN['w-string'])
  expect([...document.querySelectorAll('.d-now')].map(now => now.textContent)).toEqual(['12'])
})

test('the sentence that is read leaves what it speaks of alone, and the rest goes quieter', () => {
  const page = GYM.pages.find(one => one.id === 'price')!
  const picture = figureOf('price')
  const { parts } = page.input as { parts: { on?: string }[] }
  const quiet = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('.d-block')].filter(block => 'quiet' in block.dataset).map(block => block.dataset.type)
  const at = (n: number) => { const { container } = render(<DrawingFigure picture={picture} said={null} look="asking" lit={parts[n]!.on ? { on: parts[n]!.on! } : null} />); return container }
  expect(quiet(at(1))).toEqual(['card', 'sum'])
  const letter = at(0)
  expect(quiet(letter)).toEqual(['card', 'row'])
  expect([...letter.querySelectorAll<HTMLElement>('.d-sum [data-part]')].filter(one => !('quiet' in one.dataset)).map(one => one.textContent)).toEqual(['x'])
  expect(quiet(at(2))).toEqual([])
})

test('the number that changes is not told apart before the row is pulled, and only then can it be tapped', () => {
  const page = GYM.pages.find(one => one.id === 'bill')!
  const setAnswer = show(page.input)
  const picks = () => screen.getAllByRole('radio') as HTMLButtonElement[]
  expect(picks().map(one => one.disabled)).toEqual([true, true, true])
  expect(document.querySelector('.d-sum .d-live')).toBeNull()
  fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
  expect(setAnswer).toHaveBeenCalledWith({ value: { n: 4, part: [] }, evaluation: 'unsubmitted' })
  cleanup()
  show(page.input, { evaluation: 'unsubmitted', value: { n: 4, part: [] } } as PageAnswer)
  expect(picks().map(one => one.disabled)).toEqual([false, false, false])
})

test('Check waits for what the goal asks about, not for a row that is only tried', () => {
  const input = takeHoldKind.input.parse(GYM.pages.find(one => one.id === 'bill')!.input)
  const { canCheck } = takeHoldKind.question!
  expect(canCheck(input, { n: 7, part: [] })).toBe(false)
  expect(canCheck(input, { n: 3, part: [1] })).toBe(true)
})

test('a wrong worth for x tips the scale', () => {
  const lean = (said: number) => { const { container } = render(<DrawingFigure picture={figureOf('again')} said={said} look="again" />); return container.querySelector<HTMLElement>('.d-balance')!.dataset.lean }
  expect([lean(10), lean(6), lean(3)]).toEqual(['-1', '0', '1'])
})

test('the hand of a clock turns the short way to the answer, and back when it is tried again', () => {
  const picture = Drawing.parse({ type: 'drawing', says: 'A clock.', draw: [{ type: 'dial', numbers: 12, hand: 'if(checked, answer, 10)', was: 10 }] })
  const turned = () => [...document.querySelectorAll<SVGElement>('.d-hand')].map(hand => hand.style.transform)
  const { rerender } = render(<DrawingFigure picture={picture} said={null} look="asking" />)
  expect(turned()).toEqual(['rotate(300deg)', 'rotate(300deg)'])
  rerender(<DrawingFigure picture={picture} said={2} look="right" />)
  expect(turned()).toEqual(['rotate(300deg)', 'rotate(420deg)'])
  rerender(<DrawingFigure picture={picture} said={null} look="asking" />)
  expect(turned()).toEqual(['rotate(300deg)', 'rotate(300deg)'])
  expect([...document.querySelectorAll('.d-dialnumber')].map(one => one.textContent)).toEqual(Array.from({ length: 12 }, (_, i) => `${i + 1}`))
})

test('what stands inside a square of a grid is not measured from the edge', () => {
  show(WRITTEN['d-robot'])
  expect(document.querySelectorAll('.d-now')).toHaveLength(0)
  expect(screen.getByRole('slider')).toBeTruthy()
})
