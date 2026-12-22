import { fireEvent, render, screen } from '@testing-library/react'
import { reportSchema } from '@syntax-platform/course/reports'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries, logError, logInfo } from './log'
import { readDraft, sendWaiting, waitingReports } from './logReportSend'
import { ReportSheet } from './logReportSheet'
import { callServer } from './server'

const answers = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
beforeEach(() => {
  clearLogEntries()
  localStorage.clear()
  answers.mockReset()
  vi.stubGlobal('fetch', answers)
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.test')
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('gives a call one id, sends it, and notes it when the server refuses or is silent', async () => {
  answers.mockResolvedValueOnce(new Response('{"error":"No such course.","code":"not_found"}', { status: 404 })).mockRejectedValueOnce(new TypeError('network'))
  await callServer('GET', '/api/published/course/x?secret=words', undefined, { auth: 'none' })
  await callServer('GET', '/api/community', undefined, { auth: 'none' })
  const id = (answers.mock.calls[0]![1].headers as Record<string, string>)['x-request-id']!
  expect(id).toMatch(/^[0-9a-f]{16}$/)
  const [refused, silent] = getLogEntries()
  expect(refused).toMatchObject({ event: 'server.refused', data: { requestId: id, path: '/api/published/course/x', status: 404, code: 'not_found' } })
  expect(silent).toMatchObject({ event: 'server.no_answer', data: { reason: 'TypeError' } })
  expect(silent!.data!.requestId).not.toBe(id)
})

it('asks the same question once while it waits, and again after a change', async () => {
  answers.mockImplementation(async () => new Response('{}'))
  const ask = () => callServer('GET', '/api/community', undefined, { auth: 'none' })
  await Promise.all([ask(), ask()])
  expect(answers).toHaveBeenCalledTimes(1)
  await Promise.all([ask(), callServer('POST', '/api/x', {}, { auth: 'none' }), ask()])
  expect(answers).toHaveBeenCalledTimes(4)
})

const bodies = () => answers.mock.calls.map(call => JSON.parse(call[1].body as string))
const box = () => screen.getByLabelText(/What were you doing/) as HTMLTextAreaElement
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('sends on the first press, then takes the words as a second report that names the first', async () => {
  logInfo('auth', 'auth.sign_in', 'Signed in as Ann.', { displayName: 'Ann', uid: 'user_1', method: 'google' })
  logError('app', 'app.page_load_failed', 'The Library page could not be loaded.', { stack: 'TypeError: Ann said no\n at x (https://a.test/assets/Library-ab1.js:1:204)' })
  answers.mockImplementation(async () => new Response('{}', { status: 201 }))
  render(<ReportSheet onClosed={() => {}} />)
  expect(screen.getByText('The Library page could not be loaded.')).toBeTruthy()
  expect(screen.queryByRole('textbox')).toBeNull()
  press('Send')
  await screen.findByText('Sent. Thank you.')
  expect(bodies()).toHaveLength(1)
  fireEvent.change(box(), { target: { value: 'The page went wrong when Ann pressed Next.' } })
  fireEvent.keyDown(box(), { key: 'Enter', metaKey: true })
  await screen.findByText('Added. Thank you.')
  const [first, second] = bodies()
  expect(first).toMatchObject({ note: '', lines: [{ event: 'auth.sign_in', data: { method: 'google' } }, { event: 'app.page_load_failed', data: { kind: 'TypeError', at: 'Library-ab1.js:1:204' } }] })
  expect(second).toMatchObject({ about: first.id, note: 'the page * wrong when * * next', lines: [] })
  for (const one of [first, second]) expect(reportSchema.safeParse(one).success).toBe(true)
  expect(JSON.stringify(bodies())).not.toContain('Ann')
})

it('keeps a report that could not go, and sends it by itself later', async () => {
  answers.mockResolvedValue(new Response('{}', { status: 429 }))
  render(<ReportSheet onClosed={() => {}} />)
  expect(screen.getByText('Syntax noticed no error')).toBeTruthy()
  press('Send')
  await screen.findByText('Saved, not sent yet')
  const [kept] = waitingReports()
  answers.mockImplementation(async () => new Response('{}', { status: 201 }))
  await sendWaiting()
  expect(waitingReports()).toEqual([])
  expect(bodies().at(-1).id).toBe(kept!.id)
})

it('gives back words that were closed by accident, for the report they belong to', async () => {
  answers.mockImplementation(async () => new Response('{}', { status: 201 }))
  const { unmount } = render(<ReportSheet onClosed={() => {}} />)
  press('Send')
  await screen.findByText('Sent. Thank you.')
  fireEvent.change(box(), { target: { value: 'I pressed' } })
  unmount()
  render(<ReportSheet onClosed={() => {}} />)
  expect(box().value).toBe('I pressed')
  press('Add')
  await screen.findByText('Added. Thank you.')
  expect(bodies()[1].about).toBe(bodies()[0].id)
  expect(readDraft()).toBeNull()
})
