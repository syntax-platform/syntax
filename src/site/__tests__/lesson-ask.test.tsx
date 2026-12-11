import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LessonAsk } from '../lesson/LessonAsk'

describe('the first lesson question', () => {
  it('says nothing until Check, then a hint, and keeps the answer hidden on the first miss', () => {
    render(<LessonAsk lessonId="cm-4" lessonName="Turning points" />)
    expect(screen.getByTestId('lesson-verdict').textContent).toBe('')
    fireEvent.click(screen.getByTestId('lesson-choice-flat'))
    expect(screen.getByTestId('lesson-verdict').textContent).toBe('')
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByTestId('lesson-verdict').textContent).toContain('changes direction')
    expect(screen.getByTestId('lesson-verdict').textContent).not.toContain('peak')
    expect(screen.getByTestId('lesson-check').textContent).toBe('Check')
  })

  it('names the idea when the choice is right, and the check stays in place', () => {
    render(<LessonAsk lessonId="cm-1" lessonName="Distance over time" />)
    fireEvent.click(screen.getByTestId('lesson-choice-10'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByTestId('lesson-verdict').textContent).toContain('10')
    expect(screen.getByTestId('lesson-check').textContent).toBe('Checked')
    expect(screen.getByTestId('lesson-check').hasAttribute('disabled')).toBe(true)
  })
})
