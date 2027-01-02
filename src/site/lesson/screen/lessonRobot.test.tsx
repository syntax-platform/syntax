import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { withDoc } from '../../courses/fromDoc'
import { DEFAULT_SITE_PREFS, type FullPrefs } from '../../settings/settingsModel'
import { voiceIsHere } from '../robot/voiceHere'
import { LessonScreen } from './LessonScreen'

vi.mock('../../core/labs', async importOriginal => ({ ...await importOriginal<object>(), useLab: (id: string) => id === 'readAloud' }))
beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600) })
afterEach(() => { cleanup(); voiceIsHere(false); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

const course = withDoc({
  id: 'robot', name: 'Robot', subject: 'Math', author: 'Syntax', quietLine: 'A short line.',
  cover: { hue: 'blue', art: 'parabola', description: 'An arc' },
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'q', kind: 'choose-one', input: { prompt: 'Which?', choices: [{ id: 'a', label: 'Yes' }, { id: 'b', label: 'No' }, { id: 'c', label: 'Maybe' }], answer: 'a', why: 'It is.' }, help: { step: 'What did you count?' } }] }],
  progress: { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, finishedAt: null },
  addedAt: 1, enabled: true, isSample: false,
})
const told = withDoc({ ...course, lessons: [{ ...course.lessons[0]!, pages: [{ id: 't', kind: 'text', input: { body: 'You have ten fingers. They sit on two hands.' } }, course.lessons[0]!.pages![0]!] }] })
function Lesson({ robot = 'talks', of = course }: { robot?: FullPrefs['robot']; of?: typeof course }) {
  const [prefs, setPrefs] = useState<FullPrefs>({ ...DEFAULT_SITE_PREFS, robot })
  return <LessonScreen course={of} lessonId="one" lessonName="One" fullPrefs={prefs} onFullPrefsChange={next => setPrefs(was => ({ ...was, ...next }))} onNavigate={() => {}} onClose={() => {}} />
}

it('answers are checked as ever when the server has no voice', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
  render(<Lesson />)
  expect(await screen.findByTestId('lesson-robot', {}, { timeout: 4000 })).toBeTruthy()
  fireEvent.click(document.querySelector('.sx-page-choice')!)
  fireEvent.click(screen.getByTestId('lesson-action'))
  await waitFor(() => expect(document.querySelector('[data-verdict=right]')).toBeTruthy())
})

it('speaks of no voice where the server has none', async () => {
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://voice.test')
  const asked = vi.fn(async (_: string, sent?: RequestInit) => ({ ok: true, json: async () => ({ recordings: JSON.parse(String(sent?.body ?? '{"sentences":[]}')).sentences?.map(() => null) ?? [], more: false }) }))
  vi.stubGlobal('fetch', asked)
  render(<Lesson />)
  await screen.findByTestId('lesson-robot', {}, { timeout: 5000 })
  await waitFor(() => expect(asked.mock.calls.some(([url]) => url.includes('/api/voice'))).toBe(true), { timeout: 3000 })
  await act(async () => { await new Promise(done => setTimeout(done, 1500)) })
  expect(screen.queryByTestId('robot-mute')).toBeNull()
  fireEvent.click(screen.getByTestId('lesson-menu'))
  expect((await screen.findByTestId('lesson-menu-robot')).textContent).toContain('Here')
  expect(screen.queryByTestId('lesson-menu-pace')).toBeNull()
})

it('has no room in a lesson where it was put away', () => {
  render(<Lesson robot="away" />)
  expect(screen.queryByTestId('lesson-robot-place')).toBeNull()
})

it('is muted and heard again with one key, and that is kept', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
  voiceIsHere()
  render(<Lesson />)
  const mute = await screen.findByTestId('robot-mute', {}, { timeout: 5000 })
  fireEvent.click(mute)
  expect(screen.getByTestId('robot-mute').getAttribute('aria-label')).toBe('Turn the Voice On')
  fireEvent.click(screen.getByTestId('robot-mute'))
  expect(screen.getByTestId('robot-mute').getAttribute('aria-label')).toBe('Mute')
})

it('reads out a page that asks nothing, is quiet over a question, and a press after a wrong answer opens the help and says it', async () => {
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://voice.test')
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  Element.prototype.scrollIntoView = () => {}
  Element.prototype.animate = () => ({ cancel() {} }) as unknown as Animation
  const said: string[] = [], asked: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, sent?: RequestInit) => {
    if (!url.includes('/api/voice')) return new Response('', { status: 503 })
    if (!sent?.body) return { ok: true, blob: async () => decodeURIComponent(url.split('/').at(-1)!) }
    const { sentences } = JSON.parse(String(sent.body)) as { sentences: string[] }
    asked.push(...sentences)
    return { ok: true, json: async () => ({ recordings: sentences.map(one => ({ id: encodeURIComponent(one), words: [[0, 1]], mouth: '55' })), more: false }) }
  }))
  Object.assign(URL, { createObjectURL: (one: string) => `blob:${encodeURIComponent(one)}`, revokeObjectURL() {} })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async function (this: HTMLMediaElement) { player = this; said.push(decodeURIComponent(this.src.slice(5)).replaceAll('\n', ' ')) })
  let player: HTMLMediaElement
  /** It says all it has to say. */
  const ends = async (next: string) => { for (let n = 0; n < 8 && robot.getAttribute('aria-label') === 'Pause'; n++) { const at = said.length; act(() => { player.dispatchEvent(new Event('ended')) }); await waitFor(() => expect(said.length > at || robot.getAttribute('aria-label') !== 'Pause').toBe(true), { timeout: 3000 }) } await named(next) }
  render(<Lesson of={told} />)
  const robot = await screen.findByTestId('lesson-robot', {}, { timeout: 5000 })
  const named = (name: string) => waitFor(() => expect(robot.getAttribute('aria-label')).toBe(name), { timeout: 5000 })
  await named('Pause')
  fireEvent.click(robot)
  await named('Go On')
  fireEvent.click(robot)
  await named('Pause')
  await ends('Say That Again')
  expect([...new Set(said)]).toEqual(['You have ten fingers.', 'They sit on two hands.'])
  fireEvent.click(screen.getByTestId('lesson-action'))
  await waitFor(() => expect(document.querySelector('.sx-page-choice')).toBeTruthy())
  await named('Say Hello')
  const quiet = said.length
  fireEvent.click([...document.querySelectorAll('.sx-page-choice')].find(one => one.textContent!.includes('No'))!)
  fireEvent.click(screen.getByTestId('lesson-action'))
  expect(said.length).toBe(quiet)
  await waitFor(() => expect(said.length).toBeGreaterThan(quiet), { timeout: 3000 })
  await ends('Ask for Help')
  fireEvent.click(robot)
  await waitFor(() => expect(said.at(-1)).toBe('What did you count?'))
  expect(screen.getByTestId('page-why').textContent).toBe('What did you count?')
  await ends('Say That Again')
  const times = said.length
  fireEvent.click(robot)
  await waitFor(() => expect(said.slice(times)).toEqual(['What did you count?']))
  // Nothing is made or sent twice.
  expect(new Set(asked).size).toBe(asked.length)
}, 20_000)

it('opens the same help with the Hint button and no voice, and a hint from before where there is none', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
  const shown = async (page: object) => {
    const old = withDoc({ ...course, lessons: [{ ...course.lessons[0]!, pages: [{ ...course.lessons[0]!.pages![0]!, ...page }] }] })
    render(<LessonScreen course={old} lessonId="one" lessonName="One" fullPrefs={{ ...DEFAULT_SITE_PREFS, robot: 'away', showHints: true }} onFullPrefsChange={() => {}} onNavigate={() => {}} onClose={() => {}} />)
    fireEvent.click(await screen.findByTestId('lesson-hint'))
    const words = screen.getByTestId('page-why').textContent
    cleanup()
    return words
  }
  const input = { ...course.lessons[0]!.pages![0]!.input as object, hint: 'Count them once more.' }
  expect(await shown({})).toBe('What did you count?')
  expect(await shown({ input })).toBe('What did you count?')
  expect(await shown({ input, help: undefined })).toBe('Count them once more.')
})
