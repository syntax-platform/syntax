import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { withDoc } from '../courses/fromDoc'
import { CourseRemakePage } from '../pages/CourseRemakePage'

const choices = [['a', '3'], ['b', '5'], ['c', '7']].map(([id, label]) => ({ id, label, hint: 'Go up from 2.' }))
const open = (before: object) => render(<CourseRemakePage onBack={() => {}} courseId="graph" lessonId="one" onNavigate={vi.fn()} course={withDoc({
  id: 'graph', name: 'Graph', subject: 'Maths', author: 'Syntax', quietLine: 'A graph.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' }, lessons: [{ id: 'one', name: 'One', pages: [{ id: 'high', kind: 'choose-one', before: [before], input: { prompt: 'How high is it at 2?', choices, answer: 'b', why: 'Two twos and one.' } }] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null }, addedAt: 1, enabled: true, isSample: false,
} as never)} />)
const landed = () => screen.getByTestId('page-graph').querySelector<SVGElement>('.sx-plot-landed')
const press = () => fireEvent.click(screen.getByTestId('lesson-action'))

describe('A graph above a question', () => {
  afterEach(() => { cleanup(); localStorage.clear() })

  // As an author writes it, with everything that may be left out left out.
  it('draws the answer once it is checked, and never before', () => {
    open({ plot: { y: { min: -2, max: 8 }, curves: [{ formula: '2x + 1' }] }, answer: { point: [2, 'answer'] } })
    fireEvent.click(screen.getByTestId('page-choice-a'))
    expect(landed()).toBeNull()
    press()
    expect(landed()!.dataset.look).toBe('again')
    expect(landed()!.querySelector('.sx-plot-miss')).not.toBeNull()
    expect(screen.getByTestId('page-graph').querySelector('[role=status]')!.textContent).toBe('At x = 2, the line is higher than 3.')
    press()
    expect(landed()).toBeNull()
    fireEvent.click(screen.getByTestId('page-choice-b'))
    press()
    expect(landed()!.dataset.look).toBe('right')
  })

  it('still shows the words of a graph from before', () => {
    open({ plot: { prompt: 'Water in a tank.', curves: [{ formula: 'x' }] } })
    expect(document.querySelector('.sx-page-prompt')!.textContent).toMatch(/^Water in a tank\. /)
  })
})
