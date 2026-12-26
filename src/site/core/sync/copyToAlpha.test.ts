import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { copyToAlpha } from './copyToAlpha'
import { callAction } from '../server'
import { readSavedCourses } from '../../courses'

vi.mock('../server', async load => ({ ...await load<typeof import('../server')>(), callAction: vi.fn() }))
vi.mock('../../courses', async load => ({ ...await load<typeof import('../../courses')>(), readSavedCourses: vi.fn() }))

const ALPHA = { server: 'https://alpha.example' }
const made = (id: string, more = {}) => ({ id, isSample: false, doc: { id, name: id, lessons: [] }, ...more }) as unknown as ReturnType<typeof readSavedCourses>[number]

beforeEach(() => {
  vi.stubEnv('VITE_SYNTAX_ALPHA_SERVER_URL', 'https://alpha.example/')
  vi.mocked(callAction).mockReset().mockResolvedValue({ ok: true, value: {} } as never)
})
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers() })

it('sends the courses made here, then the progress, and only to Alpha', async () => {
  vi.mocked(readSavedCourses).mockReturnValue([made('mine', { serverId: 'on-server' }), made('official', { isSample: true }), made('second')])
  await copyToAlpha()
  const calls = vi.mocked(callAction).mock.calls
  expect(calls.map(([name]) => name)).toEqual(['create_course', 'create_course', 'sync_progress'])
  expect(calls.map(([, , options]) => options)).toEqual([ALPHA, ALPHA, ALPHA])
  expect(calls[0]?.[1]).toMatchObject({ requestId: 'copy-on-server' })
})

it('goes on when Alpha has a course already, and stops when nobody is signed in', async () => {
  vi.mocked(readSavedCourses).mockReturnValue([made('mine'), made('second')])
  vi.mocked(callAction).mockResolvedValueOnce({ ok: false, why: 'failed', say: '', status: 409 })
  await copyToAlpha()
  expect(callAction).toHaveBeenCalledTimes(3)
  vi.mocked(callAction).mockReset().mockResolvedValue({ ok: false, why: 'signed-out', say: '', status: 0 })
  await copyToAlpha()
  expect(callAction).toHaveBeenCalledTimes(1)
})

it('never keeps anybody waiting for an Alpha that does not answer', async () => {
  vi.useFakeTimers()
  vi.mocked(readSavedCourses).mockReturnValue([made('mine')])
  vi.mocked(callAction).mockReturnValue(new Promise(() => undefined))
  const done = vi.fn()
  void copyToAlpha().then(done)
  await vi.advanceTimersByTimeAsync(8_000)
  expect(done).toHaveBeenCalled()
})
