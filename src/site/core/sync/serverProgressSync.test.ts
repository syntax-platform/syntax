import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  markCourseLessonFinished,
  readAllCourseProgress,
  readLocalLessonActivityRecords,
  resetSiteExtensionsForTest,
} from '../../courses'
import { setSessionTokenGetter } from '../auth/sessionToken'
import { syncProgressWithServer } from './serverProgressSync'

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

  it('posts local progress to /api/progress and merges the authoritative server response locally', async () => {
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
          firstLessonDay: '2026-12-19',
          updatedAt: newerTs,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await syncProgressWithServer()
    expect(result).toEqual({ synced: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(readAllCourseProgress().c1?.completedLessonIds.sort()).toEqual(['l1', 'l2'])
    expect(readAllCourseProgress().c1?.lastPlayedAt).toBe(newerTs)
    expect(readLocalLessonActivityRecords()).toHaveLength(2)
  })
})
