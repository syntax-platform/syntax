import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { reportSchema } from '@syntax-platform/course/reports'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearLogEntries, getLogEntries, logInfo } from './log'
import { ReportSheet } from './logReportSheet'
import { callServer } from './server'

const answers = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
beforeEach(() => {
  clearLogEntries()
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

it('sends what the person wrote with the recent log, and nothing personal from it', async () => {
  logInfo('auth', 'auth.sign_in', 'Signed in as Ann.', { displayName: 'Ann', uid: 'user_1', method: 'google' })
  answers.mockResolvedValue(new Response('{"id":"x"}', { status: 201 }))
  render(<ReportSheet onClosed={() => {}} />)
  fireEvent.change(screen.getByLabelText(/What happened/), { target: { value: 'The page went white.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await screen.findByText(/^Sent\./)
  const sent = JSON.parse(answers.mock.calls[0]![1].body as string)
  expect(reportSchema.safeParse(sent).success).toBe(true)
  expect(sent.note).toBe('The page went white.')
  expect(sent.lines).toEqual([expect.objectContaining({ event: 'auth.sign_in', data: { method: 'google' } })])
  expect(JSON.stringify(sent)).not.toContain('Ann')
})

it('keeps the words, and offers to copy them, when it cannot be sent', async () => {
  answers.mockRejectedValue(new TypeError('network'))
  render(<ReportSheet onClosed={() => {}} />)
  fireEvent.change(screen.getByLabelText(/What happened/), { target: { value: 'Stuck.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy())
  expect((screen.getByLabelText(/What happened/) as HTMLTextAreaElement).value).toBe('Stuck.')
})
