import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { withDoc } from '../../courses/fromDoc'
import { DEFAULT_SITE_PREFS, type FullPrefs } from '../../settings/settingsModel'
import { LessonScreen } from './LessonScreen'

vi.mock('../../core/labs', async importOriginal => ({ ...await importOriginal<object>(), useLab: (id: string) => id === 'readAloud' }))
beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600) })
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

const course = withDoc({
  id: 'robot', name: 'Robot', subject: 'Math', author: 'Syntax', quietLine: 'A short line.',
  cover: { hue: 'blue', art: 'arc', description: 'An arc' },
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }, { id: 'c', label: 'Maybe' }], answer: 'a', why: 'It is.' }, say: 'Pick the one you counted.', help: { ask: 'What did you count?' } }] }],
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

it('says the page\'s own line and never reads the page, and asks the question back when somebody who was wrong presses it, and then says the reply again', async () => {
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://voice.test')
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  const said: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, sent?: RequestInit) => {
    if (!url.includes('/api/voice')) return new Response('', { status: 503 })
    if (!sent?.body) return { ok: true, blob: async () => decodeURIComponent(url.split('/').at(-1)!) }
    const { sentences } = JSON.parse(String(sent.body)) as { sentences: string[] }
    return { ok: true, json: async () => ({ recordings: sentences.map(one => ({ id: encodeURIComponent(one), words: [[0, 1]], mouth: '55' })), more: false }) }
  }))
  Object.assign(URL, { createObjectURL: (one: string) => `blob:${encodeURIComponent(one)}`, revokeObjectURL() {} })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async function (this: HTMLMediaElement) { player = this; said.push(decodeURIComponent(this.src.slice(5)).replaceAll('\n', ' ')) })
  let player: HTMLMediaElement
  /** It says all it has to say. */
  const ends = async (next: string) => { for (let n = 0; n < 8 && robot.getAttribute('aria-label') === 'Pause'; n++) { const at = said.length; act(() => { player.dispatchEvent(new Event('ended')) }); await waitFor(() => expect(said.length > at || robot.getAttribute('aria-label') !== 'Pause').toBe(true), { timeout: 3000 }) } await named(next) }
  render(<Lesson />)
  const robot = await screen.findByTestId('lesson-robot', {}, { timeout: 5000 })
  const named = (name: string) => waitFor(() => expect(robot.getAttribute('aria-label')).toBe(name), { timeout: 5000 })
  await named('Pause')
  fireEvent.click(robot)
  await named('Go On')
  fireEvent.click(robot)
  await named('Pause')
  fireEvent.click([...document.querySelectorAll('.sx-page-choice')].find(one => one.textContent!.includes('No'))!)
  fireEvent.click(screen.getByTestId('lesson-action'))
  expect([...new Set(said)]).toEqual(['Pick the one you counted.'])
  const before = said.length
  await waitFor(() => expect(said.length).toBeGreaterThan(before), { timeout: 3000 })
  await ends('Ask for Help')
  const reply = said[before]
  fireEvent.click(robot)
  await waitFor(() => expect(said.at(-1)).toBe('What did you count?'))
  await ends('Say That Again')
  fireEvent.click(robot)
  await waitFor(() => expect(said.at(-1)).toBe(reply))
}, 20_000)
