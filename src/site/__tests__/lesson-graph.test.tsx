import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LessonDistanceGraph } from '../lesson/LessonDistance'

describe('the lesson graph', () => {
  it('draws the distance and slides the point with the arrow key', () => {
    render(<LessonDistanceGraph />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('4 along the line')
    const slider = screen.getByRole('slider', { name: /distance/i })
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(screen.getByTestId('lesson-graph').textContent).toContain('5 along the line')
    fireEvent.keyDown(screen.getByRole('slider', { name: /distance/i }), { key: 'ArrowLeft' })
    expect(screen.getByTestId('lesson-graph').textContent).toContain('4 along the line')
  })
})
