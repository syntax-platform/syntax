import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { withDoc } from '../../courses/fromDoc'
import { DEFAULT_SITE_PREFS, type FullPrefs } from '../../settings/settingsModel'
import { LessonScreen } from './LessonScreen'

vi.mock('../../core/labs', async importOriginal => ({ ...await importOriginal<object>(), useLab: (id: string) => id === 'readAloud' }))
beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600) })
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const course = withDoc({
  id: 'robot', name: 'Robot', subject: 'Math', author: 'Syntax', quietLine: 'A short line.',
  cover: { hue: 'blue', art: 'arc', description: 'An arc' },
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }], answer: 'a', why: 'It is.' } }] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
  addedAt: 1, enabled: true, isSample: false,
})
function Lesson({ robot = 'talks' }: { robot?: FullPrefs['robot'] }) {
  const [prefs, setPrefs] = useState<FullPrefs>({ ...DEFAULT_SITE_PREFS, robot })
  return <LessonScreen course={course} lessonId="one" lessonName="One" fullPrefs={prefs} onFullPrefsChange={next => setPrefs(was => ({ ...was, ...next }))} onNavigate={() => {}} onClose={() => {}} />
}

it('answers are checked as ever when the server has no voice', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
  render(<Lesson />)
  expect(await screen.findByTestId('lesson-robot', {}, { timeout: 4000 })).toBeTruthy()
  fireEvent.click(document.querySelector('.sx-page-choice')!)
  fireEvent.click(screen.getByTestId('lesson-action'))
  await waitFor(() => expect(document.querySelector('[data-verdict=right]')).toBeTruthy())
})

it('has no room in a lesson where it was put away', () => {
  render(<Lesson robot="away" />)
  expect(screen.queryByTestId('lesson-robot-place')).toBeNull()
})

it('is muted and heard again with one key, and that is kept', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
  render(<Lesson />)
  const mute = await screen.findByTestId('robot-mute', {}, { timeout: 5000 })
  fireEvent.click(mute)
  expect(screen.getByTestId('robot-mute').getAttribute('aria-label')).toBe('Turn the Voice On')
  fireEvent.click(screen.getByTestId('robot-mute'))
  expect(screen.getByTestId('robot-mute').getAttribute('aria-label')).toBe('Mute')
})
