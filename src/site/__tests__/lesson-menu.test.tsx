import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LessonMenu } from '../lesson/screen/LessonMenu'
import type { Sides } from '../lesson/screen/fit'
import type { QuestionSide } from '../settings/settingsModel'

function openMenu(sides: Sides, side: QuestionSide = 'left') {
  const onQuestionSideChange = vi.fn()
  const askSides = vi.fn(() => sides)
  render(<LessonMenu soundOn questionSide={side} onQuestionSideChange={onQuestionSideChange} askSides={askSides} fresh onStartOver={() => {}} />)
  expect(askSides).not.toHaveBeenCalled()
  fireEvent.click(screen.getByTestId('lesson-menu'))
  const [left, top, right] = ['On the Left', 'On Top', 'On the Right'].map(name => screen.getByRole<HTMLButtonElement>('menuitemradio', { name }))
  return { left: left!, top: top!, right: right!, onQuestionSideChange, askSides }
}
const chosen = () => screen.getAllByRole('menuitemradio').filter(one => one.getAttribute('aria-checked') === 'true').map(one => one.textContent)

describe('where the question stands', () => {
  it('has three places, marks the one it is and turns to another with the menu still open', () => {
    const { left, right, onQuestionSideChange } = openMenu('all')
    expect(chosen()).toEqual(['On the Left'])
    fireEvent.click(left)
    expect(onQuestionSideChange).not.toHaveBeenCalled()
    fireEvent.click(right)
    expect(onQuestionSideChange).toHaveBeenCalledWith('right')
    expect(screen.getByTestId('lesson-menu-side')).toBeTruthy()
  })

  it('marks the right on a page that is never under its question', () => {
    const { left, top, right } = openMenu('beside', 'top')
    expect(chosen()).toEqual(['On the Right'])
    expect([left, top, right].map(one => one.disabled)).toEqual([false, true, false])
  })

  it('asks the page only when it opens, and again when the window changes', () => {
    const { askSides } = openMenu('all')
    expect(askSides).toHaveBeenCalledTimes(1)
    askSides.mockReturnValue('narrow')
    fireEvent(window, new Event('resize'))
    expect(screen.getByTestId('lesson-menu-side').textContent).toContain('Needs a Wider Screen')
  })

  it('is walked with the arrow keys, over the one that is quiet', () => {
    const { left, right } = openMenu('beside')
    left.focus()
    fireEvent.keyDown(left, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(right)
    fireEvent.keyDown(right, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(left)
  })

  it.each<[Sides, string]>([
    ['narrow', 'Needs a Wider Screen'],
    ['code', 'Code Stays on the Left'],
    ['already', 'Already on the Left'],
    ['none', 'Not on This Page'],
  ])('is quiet and says why where it changes nothing (%s)', (sides, why) => {
    const { left, top, right, onQuestionSideChange } = openMenu(sides)
    expect(screen.getByTestId('lesson-menu-side').textContent).toContain(why)
    for (const one of [left, top, right]) fireEvent.click(one)
    expect(chosen()).toEqual([])
    expect(onQuestionSideChange).not.toHaveBeenCalled()
  })
})
