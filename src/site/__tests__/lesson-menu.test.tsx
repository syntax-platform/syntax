import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LessonMenu } from '../lesson/screen/LessonMenu'
import type { Sides } from '../lesson/screen/fit'

function openMenu(sides: Sides, questionLeft = true) {
  const onQuestionLeftChange = vi.fn()
  render(<LessonMenu soundOn questionLeft={questionLeft} onQuestionLeftChange={onQuestionLeftChange} sides={sides} fresh onStartOver={() => {}} />)
  fireEvent.click(screen.getByTestId('lesson-menu'))
  return { row: screen.getByTestId('lesson-menu-left'), onQuestionLeftChange }
}

describe('Question on the Left', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it.each([[true, 'On'], [false, 'Off']])('says what it is and turns to the other', (now, word) => {
    const { row, onQuestionLeftChange } = openMenu('free', now)
    expect(row.textContent).toBe(`Question on the Left${word}`)
    fireEvent.click(row)
    expect(onQuestionLeftChange).toHaveBeenCalledWith(!now)
  })

  it.each<[Sides, string]>([
    ['narrow', 'Needs a Wider Screen'],
    ['code', 'Code Stays on the Left'],
    ['already', 'Already on the Left'],
    ['none', 'Not on This Page'],
  ])('is grey and says why where it changes nothing (%s)', (sides, why) => {
    const { row, onQuestionLeftChange } = openMenu(sides)
    expect(row.hasAttribute('disabled')).toBe(true)
    expect(row.textContent).toContain(why)
    fireEvent.click(row)
    expect(onQuestionLeftChange).not.toHaveBeenCalled()
  })

  it('has a short reason on a phone, so that the row stays on one line', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 639px)', media: query, addEventListener() {}, removeEventListener() {} }))
    expect(openMenu('narrow').row.textContent).toBe('Question on the LeftWide Screens')
  })
})
