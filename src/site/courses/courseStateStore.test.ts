import { beforeEach, describe, expect, it } from 'vitest'
import {
  COURSE_STATE_STORAGE_KEY,
  HOME_RECENCY_STORAGE_KEY,
  LESSON_ACTIVITY_STORAGE_KEY,
  SITE_PROGRESS_STORAGE_KEY,
  deleteCourseProgress,
  deriveCourseOrigin,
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
})
