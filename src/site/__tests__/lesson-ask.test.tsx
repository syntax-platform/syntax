import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

  it('names the idea when the choice is right, and Continue stays in the check’s place', () => {
    const onContinue = vi.fn()
    render(<LessonAsk lessonId="cm-1" lessonName="Distance over time" onContinue={onContinue} />)
    fireEvent.click(screen.getByTestId('lesson-choice-10'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByTestId('lesson-verdict').textContent).toContain('10')
    expect(screen.getByTestId('lesson-check').textContent).toBe('Continue')
    expect(screen.getByTestId('lesson-check').hasAttribute('disabled')).toBe(false)
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('moves the choice with the arrow keys and still says nothing until Check', () => {
    render(<LessonAsk lessonId="cm-4" lessonName="Turning points" />)
    const group = screen.getByRole('radiogroup')
    fireEvent.keyDown(group, { key: 'ArrowDown' })
    expect(screen.getByTestId('lesson-choice-peak').getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(screen.getByTestId('lesson-choice-peak'))
    fireEvent.keyDown(group, { key: 'ArrowDown' })
    expect(screen.getByTestId('lesson-choice-flat').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('lesson-choice-flat').tabIndex).toBe(0)
    expect(screen.getByTestId('lesson-choice-peak').tabIndex).toBe(-1)
    expect(screen.getByTestId('lesson-verdict').textContent).toBe('')
    fireEvent.keyDown(group, { key: 'End' })
    expect(screen.getByTestId('lesson-choice-climb').getAttribute('aria-checked')).toBe('true')
  })

  it('a second miss says why and does not offer Continue', () => {
    const onContinue = vi.fn()
    render(<LessonAsk lessonId="cm-4" lessonName="Turning points" onContinue={onContinue} />)
    fireEvent.click(screen.getByTestId('lesson-choice-flat'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    fireEvent.click(screen.getByTestId('lesson-choice-climb'))
    fireEvent.click(screen.getByTestId('lesson-check'))
    expect(screen.getByTestId('lesson-verdict').textContent).toContain('peak')
    expect(screen.getByTestId('lesson-check').textContent).toBe('Checked')
    expect(onContinue).not.toHaveBeenCalled()
  })
})
