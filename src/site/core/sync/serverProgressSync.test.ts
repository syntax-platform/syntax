import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  markCourseLessonFinished,
  readAllCourseProgress,
  readHomeRecency,
  readLocalLessonActivityRecords,
  resetSiteExtensionsForTest,
} from '../../courses'
import { readLayout } from '../../home/homeLayout'
import { readColorModePreference } from '../theme/colorMode'
import { setSessionTokenGetter } from '../auth/sessionToken'
import { readPreferencesUpdatedAt } from './cloudSchema'
import { clearProgressOnServer, syncProgressWithServer } from './serverProgressSync'

describe('serverProgressSync', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://courses.test')
    setSessionTokenGetter(async () => 'tok_test')
  })

  afterEach(() => {
    setSessionTokenGetter(null)
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('posts local progress and preferences to /api/progress and applies the authoritative server response locally', async () => {
    markCourseLessonFinished('c1', 'l1', 2, '2026-12-19')
    const newerTs = Date.now() + 10_000

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          progress: {
            c1: {
              completedLessonIds: ['l1', 'l2'],
              lastOpenedLessonId: 'l2',
              lastOpenedAt: newerTs,
              lastPlayedAt: newerTs,
              finishedAt: newerTs,
            },
          },
          activity: [
            { courseId: 'c1', lessonId: 'l1', localDay: '2026-12-19' },
            { courseId: 'c1', lessonId: 'l2', localDay: '2026-12-20' },
          ],
          library: [],
          preferences: {
            theme: 'dark',
            soundOn: false,
            homeLayout: { order: ['welcome', 'progress', 'lead', 'lessons'], column: 'right', row: 'bottom', hidden: ['progress'], sizes: {} },
            updatedAt: newerTs,
          },
          firstLessonDay: '2026-12-19',
          updatedAt: newerTs,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await syncProgressWithServer()
    expect(result).toEqual({ synced: true, updatedAt: newerTs })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const sentBody = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string) as {
      preferences: { updatedAt: number }
    }
    // A fresh device sends updatedAt: 0 so its defaults never overwrite saved server preferences.
    expect(sentBody.preferences.updatedAt).toBe(0)
    expect(readAllCourseProgress().c1?.completedLessonIds.sort()).toEqual(['l1', 'l2'])
    expect(readAllCourseProgress().c1?.lastPlayedAt).toBe(newerTs)
    expect(readLocalLessonActivityRecords()).toHaveLength(2)
    expect(readHomeRecency().firstLessonDay).toBe('2026-12-19')
    expect(readColorModePreference()).toBe('dark')
    expect(readLayout().hidden).toEqual(['progress'])
    expect(readLayout().column).toBe('right')
    expect(readPreferencesUpdatedAt()).toBe(newerTs)
  })

  it('clears server-stored learner progress via DELETE /api/progress', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const ok = await clearProgressOnServer()
    expect(ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://courses.test/api/progress',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })
})
