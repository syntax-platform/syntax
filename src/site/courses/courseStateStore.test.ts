import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COURSE_STATE_STORAGE_KEY,
  HOME_RECENCY_STORAGE_KEY,
  LESSON_ACTIVITY_STORAGE_KEY,
  LESSON_DRAFTS,
  SITE_PROGRESS_STORAGE_KEY,
  deleteCourseProgress,
  deriveCourseOrigin,
  finishedLessonRecords,
  getCourseCreatedAt,
  getCourseLastPlayedAt,
  getCourseOrigin,
  getSiteCourses,
  installSiteExtension,
  markCourseLessonFinished,
  migrateLegacyCourseState,
  readAllCourseProgress,
  readHomeRecency,
  readLocalLessonActivityRecords,
  readUnifiedCourseState,
  recordCourseProgressOpened,
  recordCourseViewed,
  recordLessonPlayed,
  resetSiteExtensionsForTest,
  selectHomeResumeCourse,
  selectLibraryCoursesByPriority,
} from './index'
import {
  readCourseLessonDraftsFromState,
  readLessonDraftFromState,
  writeLessonDraftInState,
} from './courseStateStore'
import { withDoc } from './fromDoc'

describe('unified course state and activity store', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
  })

  it('migrates losslessly from progress, legacy recency lastOpenedByCourse, and activity keys', () => {
    localStorage.setItem(
      SITE_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        'course-a': {
          completedLessonIds: ['l1'],
          lastOpenedLessonId: 'l1',
          lastOpenedAt: 1000,
          finishedAt: null,
        },
        'course-viewed-only': {
          completedLessonIds: [],
          lastOpenedLessonId: null,
          lastOpenedAt: 2000,
          finishedAt: null,
        },
      }),
    )
    localStorage.setItem(
      HOME_RECENCY_STORAGE_KEY,
      JSON.stringify({
        firstLessonDay: '2026-12-01',
        lastOpenedByCourse: {
          'course-a': { at: 3000, lessonId: 'l2' },
          'course-b': { at: 4000, lessonId: 'b1' },
        },
        lastFinished: null,
      }),
    )
    localStorage.setItem(
      LESSON_ACTIVITY_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        records: [{ courseId: 'course-a', lessonId: 'l1', localDay: '2026-12-01' }],
      }),
    )

    const migrated = migrateLegacyCourseState()
    expect(localStorage.getItem(COURSE_STATE_STORAGE_KEY)).not.toBeNull()
    expect(migrated.firstLessonDay).toBe('2026-12-01')
    expect(migrated.progress['course-a']).toEqual({
      completedLessonIds: ['l1'],
      lastOpenedLessonId: 'l2',
      lastOpenedAt: 3000,
      lastPlayedAt: 3000,
      finishedAt: null,
    })
    expect(migrated.progress['course-b']).toEqual({
      completedLessonIds: [],
      lastOpenedLessonId: 'b1',
      lastOpenedAt: 4000,
      lastPlayedAt: 4000,
      finishedAt: null,
    })
    expect(migrated.progress['course-viewed-only']?.lastPlayedAt).toBeNull()
    expect(migrated.activity).toEqual([
      { courseId: 'course-a', lessonId: 'l1', localDay: '2026-12-01' },
    ])
    expect(readHomeRecency().firstLessonDay).toBe('2026-12-01')
    expect(readLocalLessonActivityRecords()).toHaveLength(1)
  })

  it('distinguishes lastPlayedAt from viewing or adding a course', () => {
    installSiteExtension({
      id: 'ai-calculus',
      kind: 'course',
      name: 'Calculus with AI',
      origin: 'madeWithAi',
      createdAt: 5000,
      lessons: [
        { id: 'l1', name: 'Limits' },
        { id: 'l2', name: 'Derivatives' },
      ],
    })

    // Adding a course does not set lastPlayedAt.
    let course = getSiteCourses().courses.find(c => c.id === 'ai-calculus')!
    expect(getCourseLastPlayedAt(course)).toBeNull()
    expect(getCourseOrigin(course)).toBe('madeWithAi')
    expect(getCourseCreatedAt(course)).toBe(5000)

    // Viewing the course page updates lastOpenedAt, not lastPlayedAt.
    recordCourseViewed('ai-calculus', 6000)
    course = getSiteCourses().courses.find(c => c.id === 'ai-calculus')!
    expect(course.progress.lastOpenedAt).toBe(6000)
    expect(getCourseLastPlayedAt(course)).toBeNull()

    // Playing a lesson updates both lastOpenedAt and lastPlayedAt.
    recordLessonPlayed('ai-calculus', 'l1', 7000)
    course = getSiteCourses().courses.find(c => c.id === 'ai-calculus')!
    expect(course.progress.lastOpenedAt).toBe(7000)
    expect(getCourseLastPlayedAt(course)).toBe(7000)

    // Backwards-compatible recordCourseProgressOpened without lessonId preserves lastPlayedAt.
    recordCourseProgressOpened('ai-calculus')
    course = getSiteCourses().courses.find(c => c.id === 'ai-calculus')!
    expect(getCourseLastPlayedAt(course)).toBe(7000)
  })

  it('records lesson finishes in both progress and activity in one authoritative write', () => {
    const ok = markCourseLessonFinished('c1', 'l1', 2, '2026-12-20')
    expect(ok).toBe(true)

    const state = readUnifiedCourseState()
    expect(state.progress['c1']?.completedLessonIds).toEqual(['l1'])
    expect(state.progress['c1']?.lastPlayedAt).toBeTypeOf('number')
    expect(state.activity).toEqual([{ courseId: 'c1', lessonId: 'l1', localDay: '2026-12-20' }])
    expect(readAllCourseProgress()['c1']?.completedLessonIds).toEqual(['l1'])

    expect(deleteCourseProgress('c1')).toBe(true)
    expect(readAllCourseProgress()['c1']).toBeUndefined()
  })

  it('derives course origin and prioritizes freshly AI-created courses in Library and Home', () => {
    expect(
      deriveCourseOrigin({ id: 'x', isSample: true, source: 'sample' }),
    ).toBe('builtin')
    expect(
      deriveCourseOrigin({ id: 'x', isSample: false, source: 'link' }),
    ).toBe('community')
    expect(
      deriveCourseOrigin({ id: 'x', isSample: false, source: 'device', serverId: 'srv-1' }),
    ).toBe('madeWithAi')
    expect(
      deriveCourseOrigin({ id: 'x', isSample: false, source: 'file' }),
    ).toBe('imported')

    const now = 1_000_000_000
    const builtinPlayed = withDoc({
      id: 'builtin-1',
      name: 'Builtin',
      subject: 'Math',
      author: 'Syntax',
      quietLine: '',
      cover: { hue: 'blue', art: 'slope', description: '' },
      lessons: [{ id: 'l1', name: 'L1' }, { id: 'l2', name: 'L2' }],
      progress: {
        completedLessonIds: ['l1'],
        lastOpenedLessonId: 'l1',
        lastOpenedAt: now - 5000,
        lastPlayedAt: now - 5000,
        finishedAt: null,
      },
      addedAt: now - 10_000,
      createdAt: now - 10_000,
      origin: 'builtin',
      enabled: true,
      isSample: true,
    })
    const freshAi = withDoc({
      id: 'ai-new',
      name: 'Fresh AI Course',
      subject: 'Science',
      author: 'You',
      quietLine: '',
      cover: { hue: 'teal', art: 'orbit', description: '' },
      lessons: [{ id: 'l1', name: 'L1' }],
      progress: {
        completedLessonIds: [],
        lastOpenedLessonId: null,
        lastOpenedAt: null,
        lastPlayedAt: null,
        finishedAt: null,
      },
      addedAt: now - 1000,
      createdAt: now - 1000,
      origin: 'madeWithAi',
      enabled: true,
      isSample: false,
    })

    const prioritized = selectLibraryCoursesByPriority([builtinPlayed, freshAi], now)
    expect(prioritized.map(c => c.id)).toEqual(['ai-new', 'builtin-1'])

    const resume = selectHomeResumeCourse([builtinPlayed, freshAi])
    expect(resume?.id).toBe('builtin-1')
  })

  it('recovers cleanly when the unified key is corrupted while legacy keys remain intact', () => {
    localStorage.setItem(COURSE_STATE_STORAGE_KEY, '{corrupt-json')
    localStorage.setItem(
      SITE_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        'safe-course': {
          completedLessonIds: ['l1'],
          lastOpenedLessonId: 'l1',
          lastOpenedAt: 999,
          finishedAt: null,
        },
      }),
    )

    const progress = readAllCourseProgress()
    expect(progress['safe-course']?.completedLessonIds).toEqual(['l1'])
    expect(progress['safe-course']?.lastPlayedAt).toBe(999)
  })

  it('migrates lesson drafts from syntax.lesson.loop.v1 losslessly and deletes course drafts atomically', () => {
    localStorage.setItem(
      LESSON_DRAFTS,
      JSON.stringify({
        'one/l1': { version: 2, visits: { p1: { phase: 'passed' } } },
        'one/l2': { version: 2, visits: { p2: { phase: 'read' } } },
        'one-more/l1': { version: 2, visits: { p1: { phase: 'read' } } },
      }),
    )

    const migrated = migrateLegacyCourseState()
    expect(Object.keys(migrated.lessonDrafts).sort()).toEqual(['one-more/l1', 'one/l1', 'one/l2'])
    expect(readLessonDraftFromState('one', 'l1')).toEqual({
      version: 2,
      visits: { p1: { phase: 'passed' } },
    })

    expect(writeLessonDraftInState('one', 'l3', { version: 2, visits: {} })).toBe(true)
    expect(Object.keys(readCourseLessonDraftsFromState('one').drafts).sort()).toEqual([
      'l1',
      'l2',
      'l3',
    ])

    markCourseLessonFinished('one', 'l1', 3, '2026-12-20')
    expect(deleteCourseProgress('one')).toBe(true)
    expect(readAllCourseProgress()['one']).toBeUndefined()
    expect(readCourseLessonDraftsFromState('one').drafts).toEqual({})
    expect(readLessonDraftFromState('one-more', 'l1')).toEqual({
      version: 2,
      visits: { p1: { phase: 'read' } },
    })
    expect(JSON.parse(localStorage.getItem(LESSON_DRAFTS)!)).toEqual({
      'one-more/l1': { version: 2, visits: { p1: { phase: 'read' } } },
    })
  })

  it('rolls back lesson drafts and progress together if storage quota fails', () => {
    markCourseLessonFinished('c1', 'l1', 2, '2026-12-20')
    writeLessonDraftInState('c1', 'l1', { version: 2, visits: { p1: { phase: 'passed' } } })
    const beforeDrafts = localStorage.getItem(LESSON_DRAFTS)
    const beforeProgress = localStorage.getItem(SITE_PROGRESS_STORAGE_KEY)

    const setItem = Storage.prototype.setItem
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key === SITE_PROGRESS_STORAGE_KEY) throw new Error('QuotaExceededError')
      return setItem.call(this, key, value)
    })

    try {
      expect(deleteCourseProgress('c1')).toBe(false)
    } finally {
      spy.mockRestore()
    }
    expect(localStorage.getItem(LESSON_DRAFTS)).toBe(beforeDrafts)
    expect(localStorage.getItem(SITE_PROGRESS_STORAGE_KEY)).toBe(beforeProgress)
  })

  it('prefers lastPlayedAt over lastOpenedAt when reconciling fallback finish day', () => {
    const playedDay = new Date(2026, 11, 10, 12, 0, 0).getTime()
    const viewedLaterDay = new Date(2026, 11, 18, 12, 0, 0).getTime()
    const course = withDoc({
      id: 'math-1',
      name: 'Math 1',
      subject: 'Math',
      author: 'Syntax',
      quietLine: '',
      cover: { hue: 'blue', art: 'slope', description: '' },
      lessons: [{ id: 'l1', name: 'L1' }, { id: 'l2', name: 'L2' }],
      progress: {
        completedLessonIds: ['l1'],
        lastOpenedLessonId: 'l1',
        lastOpenedAt: viewedLaterDay,
        lastPlayedAt: playedDay,
        finishedAt: null,
      },
      addedAt: playedDay,
      enabled: true,
      isSample: true,
    })
    const records = finishedLessonRecords({
      courses: [course],
      records: [],
      todayKey: '2026-12-20',
    })
    expect(records).toEqual([{ courseId: 'math-1', lessonId: 'l1', localDay: '2026-12-10' }])
  })
})
