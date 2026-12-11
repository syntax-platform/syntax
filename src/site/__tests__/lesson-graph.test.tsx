import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LessonDistanceGraph } from '../lesson/LessonDistance'
import { LessonMotion } from '../lesson/LessonMotion'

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

  it('each Curves lesson shows its own graph, and the point still slides', () => {
    const { rerender } = render(<LessonMotion lessonId="cm-1" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('4 along the line')

    rerender(<LessonMotion lessonId="cm-2" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('10 in 2, average speed 5')
    fireEvent.keyDown(screen.getByRole('slider', { name: /speed/i }), { key: 'ArrowUp' })
    expect(screen.getByTestId('lesson-graph').textContent).toContain('12 in 2, average speed 6')

    rerender(<LessonMotion lessonId="cm-3" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('Rises 4 for the same step across')

    rerender(<LessonMotion lessonId="cm-4" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('The peak is at 4')
    fireEvent.keyDown(screen.getByRole('slider', { name: /peak/i }), { key: 'ArrowRight' })
    expect(screen.getByTestId('lesson-graph').textContent).toContain('The peak is at 5')

    rerender(<LessonMotion lessonId="cm-5" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('Area 8, the distance')

    rerender(<LessonMotion lessonId="cm-6" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('The speed is increasing')

    rerender(<LessonMotion lessonId="cm-7" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('A path that bends, 3 high')
    fireEvent.keyDown(screen.getByRole('slider', { name: /bend/i }), { key: 'ArrowDown' })
    fireEvent.keyDown(screen.getByRole('slider', { name: /bend/i }), { key: 'ArrowDown' })
    fireEvent.keyDown(screen.getByRole('slider', { name: /bend/i }), { key: 'ArrowDown' })
    expect(screen.getByTestId('lesson-graph').textContent).toContain('A flat line')

    rerender(<LessonMotion lessonId="cm-8" />)
    expect(screen.getByTestId('lesson-graph').textContent).toContain('One trip, 4 along the path')
  })
})
