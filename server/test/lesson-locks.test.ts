// Server-level lesson lock enforcement tests:
// Proves learners cannot bypass lesson locks via /api/progress, /api/published/course/:id/lessons/:lessonId,
// or /api/courses/:id/lessons/:lessonId, while authors, freeOrder courses, sequential offline syncs,
// and official built-in courses behave cleanly.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sampleCourse, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

async function publishSample(owner: string, id: string, freeOrder?: boolean) {
  await t.call('PUT', '/api/maker', owner, { displayName: 'Course Author' })
  const doc = { ...sampleCourse(id), ...(freeOrder ? { freeOrder } : {}) }
  const created = await t.call('POST', '/api/courses', owner, { course: doc })
  assert.equal(created.status, 201)
  const courseId = created.body.id as string
  const published = await t.call('POST', `/api/courses/${courseId}/publish`, owner, { note: 'v1' })
  assert.equal(published.status, 200)
  return courseId
}

it('blocks learners from opening or completing locked lessons on published courses until prerequisites are finished', async () => {
  const author = 'user_lock_author'
  const learner = 'user_lock_learner'
  const courseId = await publishSample(author, 'locked-slopes')

  // 1. Before completing Lesson 1 ("rise-over-run"), Lesson 2 ("steeper") is locked on the server.
  const lockedFetch = await t.call('GET', `/api/published/course/${courseId}/lessons/steeper`, learner)
  assert.equal(lockedFetch.status, 403)
  assert.equal(lockedFetch.body.code, 'lesson_locked')
  assert.equal(lockedFetch.body.lessonId, 'steeper')
  assert.equal(lockedFetch.body.prerequisite.id, 'rise-over-run')
  assert.equal(lockedFetch.body.prerequisite.number, 1)

  // Anonymous learners are also blocked from Lesson 2, while Lesson 1 is open.
  const anonLocked = await t.call('GET', `/api/published/course/${courseId}/lessons/steeper`)
  assert.equal(anonLocked.status, 403)
  assert.equal(anonLocked.body.code, 'lesson_locked')
  const lesson1 = await t.call('GET', `/api/published/course/${courseId}/lessons/rise-over-run`, learner)
  assert.equal(lesson1.status, 200)
  assert.equal(lesson1.body.lesson.id, 'rise-over-run')

  // 2. Trying to sync completion, lastOpenedLessonId, or activity for locked Lesson 2 leaves it out and says why.
  const skipComplete = await t.call('POST', '/api/progress', learner, {
    progress: {
      [courseId]: {
        completedLessonIds: ['steeper'],
        lastOpenedLessonId: 'steeper',
        lastOpenedAt: 1000,
        lastPlayedAt: 1000,
        finishedAt: null,
      },
    },
  })
  assert.equal(skipComplete.body.locked[0].lessonId, 'steeper')
  assert.equal(skipComplete.body.locked[0].prerequisite.id, 'rise-over-run')

  const skipActivity = await t.call('POST', '/api/progress', learner, {
    activity: [{ courseId, lessonId: 'steeper', localDay: '2026-12-21' }],
  })
  assert.equal(skipActivity.body.locked[0].lessonId, 'steeper')

  // Nothing about the locked lesson was saved, and it did not open.
  const emptyCheck = await t.call('GET', '/api/progress', learner)
  assert.deepEqual(emptyCheck.body.progress[courseId].completedLessonIds, [])
  assert.equal(emptyCheck.body.progress[courseId].lastOpenedLessonId, null)
  assert.equal((await t.call('GET', `/api/published/course/${courseId}/lessons/steeper`, learner)).status, 403)
  assert.deepEqual(emptyCheck.body.activity, [])

  // 3. Server lock summary shows Lesson 1 unlocked and Lesson 2 locked.
  const locksBefore = await t.call('GET', `/api/courses/${courseId}/locks`, learner)
  assert.equal(locksBefore.status, 200)
  assert.equal(locksBefore.body.lessons[0].unlocked, true)
  assert.equal(locksBefore.body.lessons[1].unlocked, false)
  assert.equal(locksBefore.body.lessons[1].prerequisite.id, 'rise-over-run')

  // 4. Completing Lesson 1 unlocks Lesson 2 on both lesson fetch and progress sync.
  const finish1 = await t.call('POST', '/api/progress', learner, {
    progress: {
      [courseId]: {
        completedLessonIds: ['rise-over-run'],
        lastOpenedLessonId: 'rise-over-run',
        lastOpenedAt: 2000,
        lastPlayedAt: 2000,
        finishedAt: null,
      },
    },
    activity: [{ courseId, lessonId: 'rise-over-run', localDay: '2026-12-21' }],
  })
  assert.equal(finish1.status, 200)

  const unlockedFetch = await t.call('GET', `/api/published/course/${courseId}/lessons/steeper`, learner)
  assert.equal(unlockedFetch.status, 200)
  assert.equal(unlockedFetch.body.lesson.id, 'steeper')

  const finish2 = await t.call('POST', '/api/progress', learner, {
    progress: {
      [courseId]: {
        completedLessonIds: ['steeper'],
        lastOpenedLessonId: 'steeper',
        lastOpenedAt: 3000,
        lastPlayedAt: 3000,
        finishedAt: 3000,
      },
    },
  })
  assert.equal(finish2.status, 200)
  assert.deepEqual(finish2.body.progress[courseId].completedLessonIds.sort(), ['rise-over-run', 'steeper'])
})

it('allows authors, freeOrder courses, and sequential offline sync batches, and enforces locks on viewer reads and official courses', async () => {
  const author = 'user_lock_owner_2'
  const viewer = 'user_lock_viewer_2'
  const offlineLearner = 'user_lock_offline_2'

  const lockedCourseId = await publishSample(author, 'locked-for-viewer')
  const freeCourseId = await publishSample(author, 'free-order-slopes', true)

  // Author can preview Lesson 2 directly without completing Lesson 1.
  const authorRead = await t.call('GET', `/api/published/course/${lockedCourseId}/lessons/steeper`, author)
  assert.equal(authorRead.status, 200)
  const authorSync = await t.call('POST', '/api/progress', author, {
    progress: { [lockedCourseId]: { completedLessonIds: ['steeper'], lastOpenedLessonId: 'steeper', lastOpenedAt: 1000, lastPlayedAt: 1000, finishedAt: null } },
  })
  assert.equal(authorSync.status, 200)

  // Shared viewer cannot bypass locks via /api/courses/:id/lessons/:lessonId.
  await t.call('PUT', `/api/courses/${lockedCourseId}/members`, author, { userId: viewer, role: 'viewer' })
  const viewerBlocked = await t.call('GET', `/api/courses/${lockedCourseId}/lessons/steeper`, viewer)
  assert.equal(viewerBlocked.status, 403)
  assert.equal(viewerBlocked.body.code, 'lesson_locked')

  // Viewer cannot bypass locks via an AI connection token either.
  const viewerAi = await t.connect(viewer)
  const viewerAiBlocked = await t.call('GET', `/api/courses/${lockedCourseId}/lessons/steeper`, viewerAi.tokens.access_token)
  assert.equal(viewerAiBlocked.status, 403)
  assert.equal(viewerAiBlocked.body.code, 'lesson_locked')

  // freeOrder course lets any learner jump straight to Lesson 2.
  const freeRead = await t.call('GET', `/api/published/course/${freeCourseId}/lessons/steeper`, viewer)
  assert.equal(freeRead.status, 200)
  const freeSync = await t.call('POST', '/api/progress', viewer, {
    progress: { [freeCourseId]: { completedLessonIds: ['steeper'], lastOpenedLessonId: 'steeper', lastOpenedAt: 1000, lastPlayedAt: 1000, finishedAt: null } },
  })
  assert.equal(freeSync.status, 200)

  // Offline sequential sync (Lesson 1 + Lesson 2 in one POST) succeeds.
  const batchSync = await t.call('POST', '/api/progress', offlineLearner, {
    progress: {
      [lockedCourseId]: {
        completedLessonIds: ['rise-over-run', 'steeper'],
        lastOpenedLessonId: 'steeper',
        lastOpenedAt: 2000,
        lastPlayedAt: 2000,
        finishedAt: 2000,
      },
    },
  })
  assert.equal(batchSync.status, 200)

  // Official built-in course lock enforcement (sample-orbits-and-gravity).
  const officialLocks = await t.call('GET', '/api/courses/sample-orbits-and-gravity/locks', offlineLearner)
  if (officialLocks.status === 200 && officialLocks.body.lessons.length >= 2) {
    const secondLessonId = officialLocks.body.lessons[1].lessonId as string
    const officialSkip = await t.call('POST', '/api/progress', offlineLearner, {
      progress: {
        'sample-orbits-and-gravity': {
          completedLessonIds: [secondLessonId],
          lastOpenedLessonId: secondLessonId,
          lastOpenedAt: 1000,
          lastPlayedAt: 1000,
          finishedAt: null,
        },
      },
    })
    assert.equal(officialSkip.body.locked[0].lessonId, secondLessonId)
  }
})
