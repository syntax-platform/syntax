import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => {
  t = await setup()
})
after(() => t.close())

const ada = 'user_progress_ada'

it('reads empty progress, merges multi-device syncs past 8 KB, and clears cleanly', async () => {
  const initial = await t.call('GET', '/api/progress', ada)
  assert.equal(initial.status, 200)
  assert.deepEqual(initial.body, {
    progress: {},
    activity: [],
    library: [],
    preferences: {},
    firstLessonDay: null,
    updatedAt: null,
  })

  // Device A syncs a large payload (> 10 KB, well past Clerk's 8 KB metadata limit).
  const largeActivity = Array.from({ length: 180 }, (_, idx) => ({
    courseId: `course-${idx % 12}`,
    lessonId: `lesson-${idx}`,
    localDay: `2026-11-${String((idx % 28) + 1).padStart(2, '0')}`,
  }))
  const deviceABody = {
    progress: {
      'course-0': {
        completedLessonIds: ['l1'],
        lastOpenedLessonId: 'l1',
        lastOpenedAt: 1000,
        lastPlayedAt: 1000,
        finishedAt: null,
      },
    },
    activity: largeActivity,
    library: ['sample-orbits-and-gravity'],
    preferences: {
      theme: 'dark',
      soundOn: false,
      homeLayout: { order: ['welcome', 'progress', 'lead', 'lessons'], column: 'right', row: 'bottom', hidden: ['progress'], sizes: {} },
      updatedAt: 1000,
    },
    firstLessonDay: '2026-11-10',
  }
  assert.ok(JSON.stringify(deviceABody).length > 10_000, 'payload exceeds Clerk 8 KB ceiling')

  const firstSync = await t.call('POST', '/api/progress', ada, deviceABody)
  assert.equal(firstSync.status, 200)
  assert.equal(firstSync.body.activity.length, 180)
  assert.equal(firstSync.body.firstLessonDay, '2026-11-10')
  assert.equal(firstSync.body.preferences.theme, 'dark')
  assert.deepEqual(firstSync.body.preferences.homeLayout.hidden, ['progress'])

  // Device B merges a newer lesson finish and an earlier firstLessonDay without losing Device A's work.
  // Its older preferences timestamp (500 < 1000) does NOT overwrite Device A's newer preferences.
  const secondSync = await t.call('POST', '/api/progress', ada, {
    progress: {
      'course-0': {
        completedLessonIds: ['l2'],
        lastOpenedLessonId: 'l2',
        lastOpenedAt: 2000,
        lastPlayedAt: 2000,
        finishedAt: 2000,
      },
    },
    activity: [{ courseId: 'course-0', lessonId: 'l2', localDay: '2026-12-20' }],
    library: ['sample-orbits-and-gravity', 'sample-boolean-circuits'],
    preferences: { theme: 'light', soundOn: true, updatedAt: 500 },
    firstLessonDay: '2026-10-01',
  })
  assert.equal(secondSync.status, 200)
  assert.deepEqual(secondSync.body.progress['course-0'].completedLessonIds.sort(), ['l1', 'l2'])
  assert.equal(secondSync.body.progress['course-0'].lastPlayedAt, 2000)
  assert.equal(secondSync.body.progress['course-0'].finishedAt, 2000)
  assert.equal(secondSync.body.activity.length, 181)
  assert.equal(secondSync.body.firstLessonDay, '2026-10-01')
  assert.deepEqual(secondSync.body.library, ['sample-orbits-and-gravity', 'sample-boolean-circuits'])
  assert.equal(secondSync.body.preferences.theme, 'dark')

  // Delete clears all stored learner progress for this account.
  const cleared = await t.call('DELETE', '/api/progress', ada)
  assert.equal(cleared.status, 200)
  const afterClear = await t.call('GET', '/api/progress', ada)
  assert.equal(afterClear.status, 200)
  assert.deepEqual(afterClear.body.progress, {})
  assert.deepEqual(afterClear.body.activity, [])
})

it('refuses AI connections from reading or writing learner progress', async () => {
  const ai = await t.connect('user_progress_ai')
  const readRes = await t.call('GET', '/api/progress', ai.tokens.access_token)
  assert.equal(readRes.status, 403)
  assert.equal(readRes.body.code, 'not_allowed')

  const writeRes = await t.call('POST', '/api/progress', ai.tokens.access_token, { library: [] })
  assert.equal(writeRes.status, 403)
  assert.equal(writeRes.body.code, 'not_allowed')

  const deleteRes = await t.call('DELETE', '/api/progress', ai.tokens.access_token)
  assert.equal(deleteRes.status, 403)
  assert.equal(deleteRes.body.code, 'not_allowed')
})

it('syncs per-course clearedAt resets so older offline progress cannot resurrect them', async () => {
  const who = 'user_progress_reset'
  const base = await t.call('POST', '/api/progress', who, {
    progress: {
      'reset-course': {
        completedLessonIds: ['l1', 'l2'],
        lastOpenedLessonId: 'l2',
        lastOpenedAt: 1000,
        lastPlayedAt: 1000,
        finishedAt: 1000,
      },
      'kept-course': {
        completedLessonIds: ['k1'],
        lastOpenedLessonId: 'k1',
        lastOpenedAt: 1000,
        lastPlayedAt: 1000,
        finishedAt: null,
      },
    },
  })
  assert.equal(base.status, 200)

  // User resets one course at t=5000.
  const reset = await t.call('POST', '/api/progress', who, {
    progress: {
      'reset-course': {
        completedLessonIds: [],
        lastOpenedLessonId: null,
        lastOpenedAt: null,
        lastPlayedAt: null,
        finishedAt: null,
        clearedAt: 5000,
      },
    },
  })
  assert.equal(reset.status, 200)
  assert.deepEqual(reset.body.progress['reset-course'].completedLessonIds, [])
  assert.equal(reset.body.progress['reset-course'].clearedAt, 5000)
  assert.deepEqual(reset.body.progress['kept-course'].completedLessonIds, ['k1'])

  // Stale offline device sends pre-reset completion (t=2000 < 5000): must stay cleared.
  const stale = await t.call('POST', '/api/progress', who, {
    progress: {
      'reset-course': {
        completedLessonIds: ['l1', 'l2'],
        lastOpenedLessonId: 'l2',
        lastOpenedAt: 2000,
        lastPlayedAt: 2000,
        finishedAt: 2000,
      },
    },
  })
  assert.equal(stale.status, 200)
  assert.deepEqual(stale.body.progress['reset-course'].completedLessonIds, [])
  assert.equal(stale.body.progress['reset-course'].clearedAt, 5000)

  // Fresh completion after reset (t=6000 > 5000) is kept.
  const fresh = await t.call('POST', '/api/progress', who, {
    progress: {
      'reset-course': {
        completedLessonIds: ['l1'],
        lastOpenedLessonId: 'l1',
        lastOpenedAt: 6000,
        lastPlayedAt: 6000,
        finishedAt: null,
      },
    },
  })
  assert.equal(fresh.status, 200)
  assert.deepEqual(fresh.body.progress['reset-course'].completedLessonIds, ['l1'])
  assert.equal(fresh.body.progress['reset-course'].lastPlayedAt, 6000)
})

it('preserves existing preferences when both sides have no timestamp', async () => {
  const who = 'user_progress_prefs_zero'
  const first = await t.call('POST', '/api/progress', who, {
    preferences: { theme: 'dark', soundOn: false, updatedAt: null },
  })
  assert.equal(first.status, 200)
  assert.equal(first.body.preferences.theme, 'dark')

  const second = await t.call('POST', '/api/progress', who, {
    preferences: { theme: 'system', soundOn: true, updatedAt: null },
  })
  assert.equal(second.status, 200)
  assert.equal(second.body.preferences.theme, 'dark')
  assert.equal(second.body.preferences.soundOn, false)
})
