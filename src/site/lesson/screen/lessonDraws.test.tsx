import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { withDoc } from '../../courses/fromDoc'
import { LessonScreen } from './LessonScreen'

const drawn = vi.hoisted(() => [] as string[])
vi.mock('../../course/pages', async importOriginal => {
  const real = await importOriginal<typeof import('../../course/pages')>()
  return { ...real, renderPage: (...given: Parameters<typeof real.renderPage>) => { drawn.push(given[0].id); return real.renderPage(...given) } }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

const ask = (id: string) => ({ id, kind: 'choose-one', input: { prompt: `Question ${id}`, hint: 'Look once more.', choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' } })
const course = withDoc({
  id: 'draws', name: 'Draws', subject: 'Math', author: 'Syntax', quietLine: 'A short line.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
  lessons: [{ id: 'one', name: 'One', pages: [ask('first'), ask('second')] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
  addedAt: 1, enabled: true, isSample: false,
})

it('draws a page again for what it shows itself, and not for a hint or for the page after it', async () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
  render(<LessonScreen course={course} lessonId="one" lessonName="One" fullPrefs={{ drawMode: false, working: 'paper', showPlan: false, showHints: true, robot: 'talks', pace: '1' }} onNavigate={() => {}} onClose={() => {}} />)
  await act(() => new Promise<void>(seen => requestAnimationFrame(() => seen())))
  // With nothing said there is nothing to stop at on the way to the buttons.
  expect(screen.getByTestId('lesson-note').hasAttribute('tabindex')).toBe(false)
  const since = (act: () => void) => { drawn.length = 0; act(); return [...drawn] }
  expect(since(() => fireEvent.click(screen.getByTestId('lesson-hint')))).toEqual([])
  expect(screen.getByTestId('lesson-note').textContent).toContain('Look once more.')
  expect(since(() => fireEvent.click(document.querySelector('.sx-page-choice')!))).toEqual(['first'])
  expect(since(() => fireEvent.click(screen.getByTestId('lesson-action')))).toEqual(['first'])
  drawn.length = 0
  await waitFor(() => expect(document.querySelector('[data-stand=ready]')).toBeTruthy(), { timeout: 3000 })
  expect(drawn).toEqual(['second'])
})
