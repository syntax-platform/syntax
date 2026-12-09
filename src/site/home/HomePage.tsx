import type { ActivityViewState } from '../ui/activity/ActivityTimeline'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import { X } from 'lucide-react'
import {
  HOME_RECENCY_EVENT,
  SITE_COURSES_EVENT,
  computeLearningStats,
  consumeRecentFinishTransition,
  finishedLessonRecords,
  getDefaultSampleActivityRecords,
  parseLocalDayKey,
  readHomeRecency,
  readLocalLessonActivityRecords,
  recordCourseProgressOpened,
  toLocalDayKey,
  useSiteCourses,
  type LessonActivityReadResult,
  type LessonFinishRecord,
  type RecentFinishTransition,
} from '../courses'
import { CourseCover } from '../components/CourseCover'
import {
  LearningStatsIsland,
  type ProgressStatsState,
} from '../components/ProgressDonut'
import { logError, logInfo, logWarn } from '../log'
import { Part, Slot } from '../slots/Part'
import type { HomeIslandModel } from '../slots/targets'
import { Island } from '../ui/island'
import { CountMark } from '../ui/countMark'
import {
  buildHomeViewModel,
  buildTryNextCandidates,
  readInstalledHomeCourses,
  type HomeCourseItem,
} from './homeData'
import { HomeSema } from './HomeSema'
import { LessonSteps } from './HomeDecor'
import { DaysTile, DaysTileSkeleton } from './DaysTile'
import { computeStreakStats, lastSevenDayCounts } from '../courses/streak'
import type { AccountMode } from '../account/accountState'
import './home.css'

/** Signed out with nothing saved: the way in, in three short steps. */
const FIRST_STEPS = ['Find a course', 'Open its first lesson', 'Kept on this device'] as const

export interface HomeStateFixture {
  firstName?: string | null
  signedIn?: boolean
  firstLessonStartedToday?: boolean
  noLessonsStartedOnDevice?: boolean
  offline?: boolean
  loading?: boolean
  loadingTimeoutMs?: number
  loadError?: boolean
  tryNextFailed?: boolean
  courses?: HomeCourseItem[]
  tryNext?: HomeCourseItem[]
  openLessonShouldFail?: boolean
  todayKey?: string
  activityRecords?: LessonFinishRecord[]
  activityState?: ActivityViewState | 'stale'
  statsState?: ProgressStatsState
  loadActivity?: (signal?: AbortSignal) => Promise<LessonActivityReadResult>
}

export interface HomePageProps {
  firstName: string | null
  signedIn: boolean
  /**
   * signed-out hides the account tiles (days in a row, Your progress) and
   * shows the device-only empty state. Defaults from `signedIn`.
   */
  accountMode?: AccountMode
  onNavigate: (path: string) => void
  onOpenLesson?: (courseId: string, lessonId: string) => Promise<void> | void
  fixture?: HomeStateFixture
  samplesOverride?: boolean
  showSema?: boolean
}

const DEFAULT_LOAD_TIMEOUT_MS = 8000

function getInitialOffline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine === false : false
}

function handleSpaceActivate(
  event: KeyboardEvent<HTMLAnchorElement>,
  disabled: boolean,
  activate: () => void,
) {
  if (event.key !== ' ') return
  event.preventDefault()
  if (disabled) return
  activate()
}

export function HomePage({
  firstName,
  signedIn,
  accountMode,
  onNavigate,
  onOpenLesson,
  fixture,
  samplesOverride,
  showSema = true,
}: HomePageProps) {
  const { courses: siteCourses, available: availableCourses, samplesEnabled } = useSiteCourses({
    samples: samplesOverride,
  })

  // Freeze the known first name while Home is open (home.md section 5.2).
  const initialFirstNameRef = useRef<string | null>(firstName)
  const resolvedFirstName =
    fixture && 'firstName' in fixture ? (fixture.firstName ?? null) : initialFirstNameRef.current
  const resolvedSignedIn = fixture?.signedIn ?? signedIn
  // Owner, 2026-12-08 ~21:40: the days tile and Your progress belong to an
  // account (signed in, or the demo). Signed out, Home shows neither.
  const resolvedMode: AccountMode =
    fixture && 'signedIn' in fixture
      ? fixture.signedIn
        ? 'signed-in'
        : 'signed-out'
      : (accountMode ?? (signedIn ? 'signed-in' : 'signed-out'))
  const showAccountTiles = resolvedMode !== 'signed-out'

  const [liveOffline, setLiveOffline] = useState<boolean>(getInitialOffline)
  const offline = fixture?.offline ?? liveOffline

  const [progressRev, setProgressRev] = useState(0)
  const [loadingTimedOut, setLoadingTimedOut] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [openingLead, setOpeningLead] = useState(false)
  const [leadNotice, setLeadNotice] = useState<{
    lessonName: string
    courseId: string
    lessonId: string
  } | null>(null)
  const [leadRetried, setLeadRetried] = useState(false)
  const [statsRetried, setStatsRetried] = useState(false)
  // Track online/offline live
  useEffect(() => {
    const onOff = () => setLiveOffline(true)
    const onOn = () => setLiveOffline(false)
    window.addEventListener('offline', onOff)
    window.addEventListener('online', onOn)
    return () => {
      window.removeEventListener('offline', onOff)
      window.removeEventListener('online', onOn)
    }
  }, [])

  // Refresh when progress or recency changes
  useEffect(() => {
    const bump = () => setProgressRev(n => n + 1)
    window.addEventListener(SITE_COURSES_EVENT, bump)
    window.addEventListener(HOME_RECENCY_EVENT, bump)
    return () => {
      window.removeEventListener(SITE_COURSES_EVENT, bump)
      window.removeEventListener(HOME_RECENCY_EVENT, bump)
    }
  }, [])

  // 8-second loading timeout -> "Your courses didn't load" (home.md section 7.4)
  const isFixtureLoading = Boolean(fixture?.loading) && !loadingTimedOut
  useEffect(() => {
    if (!fixture?.loading) {
      setLoadingTimedOut(false)
      return
    }
    setLoadingTimedOut(false)
    const ms = fixture.loadingTimeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS
    const timer = window.setTimeout(() => {
      setLoadingTimedOut(true)
      logWarn('home', 'home.load_timeout', 'Courses did not load within eight seconds.', {
        timeoutMs: ms,
      })
    }, ms)
    return () => window.clearTimeout(timer)
  }, [fixture?.loading, fixture?.loadingTimeoutMs, retryNonce])

  const liveCourses = useMemo(() => {
    if (fixture?.courses) {
      return leadRetried
        ? fixture.courses.map(c => ({ ...c, loadFailed: false }))
        : fixture.courses
    }
    void progressRev
    return readInstalledHomeCourses(siteCourses)
  }, [fixture?.courses, leadRetried, siteCourses, progressRev])

  const tryNextPool = useMemo(() => {
    if (fixture && 'tryNext' in fixture) {
      return fixture.tryNext ?? []
    }
    const installedIds = new Set(liveCourses.map(c => c.id))
    return buildTryNextCandidates(installedIds, availableCourses)
  }, [fixture, liveCourses, availableCourses])

  const effectiveLoadError = Boolean(fixture?.loadError) || loadingTimedOut

  // The one list of finished lessons (finishedLessonRecords), the same one
  // Profile counts, so Home's days in a row and its day list agree with it.
  const activityRecordsForStats = useMemo(() => {
    if (fixture?.activityRecords) return fixture.activityRecords
    void progressRev
    const todayKey = toLocalDayKey()
    const local = readLocalLessonActivityRecords()
    const log =
      !fixture && samplesEnabled && local.length === 0
        ? getDefaultSampleActivityRecords({ samples: true, todayKey })
        : local
    return finishedLessonRecords({ courses: siteCourses, records: log, todayKey })
  }, [fixture, samplesEnabled, progressRev, siteCourses])

  const learningStats = useMemo(
    () =>
      computeLearningStats({
        courses: liveCourses.map(course => ({
          id: course.id,
          name: course.name,
          subject: course.subject,
          hue: course.hue,
          completedLessons: course.completedLessons,
          totalLessons: course.totalLessons,
          hasOpenedLesson: course.hasOpenedLesson,
          enabled: !course.disabled,
        })),
        activityRecords: activityRecordsForStats,
        todayKey: fixture?.todayKey,
      }),
    [liveCourses, activityRecordsForStats, fixture?.todayKey],
  )

  const streak = useMemo(() => {
    const today = fixture?.todayKey ?? toLocalDayKey()
    const todayUtcMs = parseLocalDayKey(today)?.utcMs ?? null
    const week = lastSevenDayCounts(activityRecordsForStats, today).map((count, i) => ({
      utcMs: todayUtcMs === null ? NaN : todayUtcMs - (6 - i) * 86_400_000,
      count,
    }))
    return {
      ...computeStreakStats(activityRecordsForStats, today),
      week,
      todayUtcMs,
    }
  }, [activityRecordsForStats, fixture?.todayKey])

  const resolvedStatsState: ProgressStatsState = isFixtureLoading
    ? 'loading'
    : fixture?.statsState && !statsRetried
      ? fixture.statsState
      : learningStats.donut.total <= 0
        ? 'empty'
        : 'ready'

  const viewModel = useMemo(
    () =>
      buildHomeViewModel({
        libraryCourses: liveCourses,
        tryNextCourses: tryNextPool,
        offline,
        tryNextFailed: fixture?.tryNextFailed,
        loadError: effectiveLoadError,
      }),
    [liveCourses, tryNextPool, offline, fixture?.tryNextFailed, effectiveLoadError],
  )

  // Return-from-finished-lesson transition (home.md section 5.9 touch #3)
  const [finishTransition, setFinishTransition] = useState<RecentFinishTransition | null>(null)
  const leadCourseId = viewModel.lead.kind === 'lesson' ? viewModel.lead.course.id : null
  useEffect(() => {
    if (fixture || !leadCourseId) return
    const transition = consumeRecentFinishTransition(leadCourseId)
    if (transition) {
      setFinishTransition(transition)
      const timer = window.setTimeout(() => setFinishTransition(null), 420)
      return () => window.clearTimeout(timer)
    }
  }, [fixture, leadCourseId])

  // Greeting quiet line logic (home.md section 5.2)
  const quietGreetingLine = useMemo(() => {
    if (fixture) {
      if (!resolvedSignedIn && fixture.firstLessonStartedToday) {
        return 'Your progress is saved on this device.'
      }
      if (resolvedSignedIn && fixture.noLessonsStartedOnDevice) {
        return 'Progress is kept on each device, so this one starts fresh.'
      }
      return ''
    }
    void progressRev
    const recency = readHomeRecency()
    const today = toLocalDayKey()
    const hasAnyProgress = liveCourses.some(c => c.completedLessons > 0 || c.hasOpenedLesson)
    if (!resolvedSignedIn && recency.firstLessonDay === today) {
      return 'Your progress is saved on this device.'
    }
    if (resolvedSignedIn && !recency.firstLessonDay && !hasAnyProgress) {
      return 'Progress is kept on each device, so this one starts fresh.'
    }
    return ''
  }, [fixture, resolvedSignedIn, liveCourses, progressRev])

  const openLesson = useCallback(
    async (course: HomeCourseItem) => {
      if (openingLead) return
      const targetPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(course.nextLessonId)}`
      setLeadNotice(null)

      if (fixture?.openLessonShouldFail || onOpenLesson) {
        setOpeningLead(true)
        try {
          if (fixture?.openLessonShouldFail) {
            await new Promise(resolve => window.setTimeout(resolve, 40))
            throw new Error('Simulated lesson open failure')
          }
          await onOpenLesson!(course.id, course.nextLessonId)
          recordCourseProgressOpened(course.id, course.nextLessonId)
          logInfo('course', 'course.lesson_opened', `Opened lesson "${course.nextLessonTitle}".`, {
            courseId: course.id,
            lessonId: course.nextLessonId,
            source: 'home-lead',
          })
        } catch (err) {
          logError('course', 'course.lesson_open_failed', `${course.nextLessonTitle} didn't open.`, {
            courseId: course.id,
            lessonId: course.nextLessonId,
            error: err instanceof Error ? err.message : String(err),
          })
          setLeadNotice({
            lessonName: course.nextLessonTitle,
            courseId: course.id,
            lessonId: course.nextLessonId,
          })
        } finally {
          setOpeningLead(false)
        }
        return
      }

      recordCourseProgressOpened(course.id, course.nextLessonId)
      logInfo('course', 'course.lesson_opened', `Opened lesson "${course.nextLessonTitle}".`, {
        courseId: course.id,
        lessonId: course.nextLessonId,
        source: 'home-lead',
      })
      onNavigate(targetPath)
    },
    [openingLead, fixture?.openLessonShouldFail, onOpenLesson, onNavigate],
  )

  const inProgressCount = useMemo(
    () =>
      liveCourses.filter(
        c => !(c.totalLessons > 0 && c.completedLessons >= c.totalLessons) && (c.completedLessons > 0 || c.hasOpenedLesson),
      ).length,
    [liveCourses],
  )

  const welcomeSummaryLine = useMemo(() => {
    if (quietGreetingLine) return quietGreetingLine
    if (liveCourses.length === 0) {
      return resolvedMode === 'signed-out' ? 'Good to have you here.' : 'Add a course to begin.'
    }
    if (
      viewModel.lead.kind === 'state' &&
      (viewModel.lead.variant === 'all-finished-with-try-next' ||
        viewModel.lead.variant === 'all-finished-none')
    ) {
      return 'Every course in your Library is finished.'
    }
    if (inProgressCount > 0) {
      return 'Pick up where you left off.'
    }
    return 'Pick a course to start.'
  }, [quietGreetingLine, liveCourses.length, viewModel.lead, inProgressCount, resolvedMode])

  const greetingText =
    resolvedSignedIn && resolvedFirstName
      ? `Welcome back, ${resolvedFirstName}`
      : resolvedMode === 'signed-out' && liveCourses.length === 0 && !isFixtureLoading
        ? 'Welcome to Syntax'
        : 'Welcome back'

  // Signed out with nothing saved and nothing loading: Home is one calm,
  // centred way in (owner, 2026-12-08), not tiles waiting to be filled.
  const firstVisit =
    resolvedMode === 'signed-out' &&
    !isFixtureLoading &&
    viewModel.lead.kind === 'state' &&
    viewModel.lead.variant === 'empty-library'

  // Which dashboard arrangement the tiles take (see home.css, "Dashboard grid").
  const homeLayout = isFixtureLoading
    ? 'loading'
    : viewModel.lead.kind !== 'lesson'
      ? 'state'
      : viewModel.alsoInProgress.length > 0
        ? 'full'
        : 'single'

  const lookingAtStateButton = !isFixtureLoading && viewModel.lead.kind === 'state'

  function renderCourseRow(options: {
    testId: string
    headingId: string
    heading: string
    courses: HomeCourseItem[]
    totalCount: number
    kind: 'in-progress' | 'not-started' | 'try-next'
    showSeeAll: boolean
    seeAllPath: string
    seeAllAriaLabel: string
  }) {
    if (options.courses.length === 0) return null

    return (
      <Island
        className="sx-home-row-section"
        aria-labelledby={options.headingId}
        data-testid={options.testId}
      >
        <div className="sx-home-row-header">
          <div className="sx-home-row-heading-wrap">
            <h2 id={options.headingId} className="sx-home-row-heading">
              {options.heading}
            </h2>
            {options.totalCount > 0 && (
              <CountMark className="sx-home-row-count">{options.totalCount}</CountMark>
            )}
          </div>
          {options.showSeeAll && (
            <a
              href={`#${options.seeAllPath}`}
              className="sx-home-see-all sx-pressable"
              aria-label={options.seeAllAriaLabel}
              data-testid={`${options.testId}-see-all`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate(options.seeAllPath)
              }}
            >
              See all
            </a>
          )}
        </div>

        <ul
          className="sx-home-card-list"
          role="list"
          data-lane="true"
          data-count={options.courses.length}
        >
          {options.courses.map(course => {
            const cardUnavailable = offline && Boolean(course.needsConnection)
            const coursePath = `/course/${encodeURIComponent(course.id)}`
            const showProgress = options.kind === 'in-progress'

            const quietLine = cardUnavailable
              ? 'Needs a connection'
              : options.kind === 'in-progress'
                ? `${course.completedLessons} of ${course.totalLessons} lessons`
                : null

            const ariaLabel = cardUnavailable
              ? `${course.name}. Needs a connection.`
              : options.kind === 'in-progress'
                ? `${course.name}. ${course.completedLessons} of ${course.totalLessons} lessons finished.`
                : options.kind === 'not-started'
                  ? `${course.name}. Not started.`
                  : `${course.name}. Not in your Library yet.`

            const navigateCourse = () => {
              if (cardUnavailable) return
              logInfo('course', 'course.opened', `Opened course "${course.name}".`, {
                courseId: course.id,
                courseName: course.name,
                source: 'home',
                row: options.kind,
              })
              onNavigate(coursePath)
            }

            const onCardClick = (event: MouseEvent<HTMLAnchorElement>) => {
              if (cardUnavailable) {
                event.preventDefault()
                return
              }
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              navigateCourse()
            }

            return (
              <li key={course.id} className="sx-home-card-item">
                <a
                  href={cardUnavailable ? undefined : `#${coursePath}`}
                  className="sx-course-card"
                  aria-label={ariaLabel}
                  aria-disabled={cardUnavailable || undefined}
                  tabIndex={cardUnavailable ? -1 : undefined}
                  data-testid={`course-card-${course.id}`}
                  onClick={onCardClick}
                  onKeyDown={event => handleSpaceActivate(event, cardUnavailable, navigateCourse)}
                >
                  <CourseCover
                    course={course}
                    isOffline={offline}
                    size="card"
                    showBadgeSlot={false}
                    showProgressLine={showProgress}
                  />
                  <h3 className="sx-course-card-name" title={course.name}>
                    {course.name}
                  </h3>
                  {quietLine && (
                    <span className="sx-course-card-meta">{quietLine}</span>
                  )}
                </a>
              </li>
            )
          })}
        </ul>
      </Island>
    )
  }

  const homeIslandModel = useMemo<HomeIslandModel>(
    () => ({
      courseCount: liveCourses.length,
      inProgressCount,
      signedIn: resolvedSignedIn,
      firstName: resolvedFirstName,
      offline,
      isLoading: isFixtureLoading,
      onNavigate,
    }),
    [
      liveCourses.length,
      inProgressCount,
      resolvedSignedIn,
      resolvedFirstName,
      offline,
      isFixtureLoading,
      onNavigate,
    ],
  )

  return (
    <div
      className="sx-home"
      data-testid="page-home"
      data-layout={homeLayout}
      data-account={resolvedMode}
      data-first-visit={firstVisit || undefined}
    >
      {/* Welcome back island */}
      <Part id="home.welcome@1" model={homeIslandModel}>
        <Island
          className={`sx-home-welcome-tab${isFixtureLoading ? ' sx-home-welcome-skeleton' : ''}`}
          data-testid="home-greeting"
          aria-label="Welcome"
        >
          {isFixtureLoading ? (
            <div className="sx-home-welcome-identity" aria-hidden="true">
              <div className="sx-home-skeleton-sema" />
              <div className="sx-home-welcome-titles">
                <div className="sx-home-skeleton-bar sx-home-skeleton-welcome-title" />
                <div className="sx-home-skeleton-bar sx-home-skeleton-welcome-sub" />
              </div>
            </div>
          ) : (
            <>
              <div className="sx-home-welcome-identity">
                {showSema && (
                  <div className="sx-home-welcome-sema-wrap">
                    <HomeSema lookingAtStateButton={lookingAtStateButton} />
                  </div>
                )}
                <div className="sx-home-welcome-titles">
                  <h1 className="sx-home-welcome-title" title={greetingText}>
                    {greetingText}
                  </h1>
                  <p className="sx-home-welcome-sub" data-testid="home-quiet-line">
                    {welcomeSummaryLine}
                  </p>
                </div>
              </div>

              {liveCourses.length > 0 && (
                <div className="sx-home-welcome-summary" data-testid="home-welcome-summary">
                  <span className="sx-home-welcome-stat">
                    <strong className="sx-home-welcome-stat-num">{liveCourses.length}</strong>{' '}
                    {liveCourses.length === 1 ? 'course' : 'courses'}
                  </span>
                  {inProgressCount > 0 && (
                    <>
                      <span className="sx-home-welcome-stat-sep" aria-hidden="true" />
                      <span className="sx-home-welcome-stat">
                        <strong className="sx-home-welcome-stat-num">{inProgressCount}</strong> in progress
                      </span>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </Island>
      </Part>

      {showAccountTiles &&
        (isFixtureLoading ? (
          <DaysTileSkeleton />
        ) : (
          liveCourses.length > 0 && (
            <DaysTile
              current={streak.currentStreak}
              best={streak.bestStreak}
              week={streak.week}
              todayUtcMs={streak.todayUtcMs}
            />
          )
        ))}

      {/* Extension slot for added Home islands */}
      <Slot id="home.islands@1" model={homeIslandModel} className="sx-home-islands" />

      {/* Lead or Loading Skeleton or Section 7 State Block */}
      <Part id="home.lead@1" model={homeIslandModel}>
      {isFixtureLoading ? (
        <div className="sx-home-loading" data-testid="home-loading">
          <span className="sx-sr-only" role="status" aria-live="polite">
            Loading your next lesson
          </span>
          <Island as="div" className="sx-home-island-lead" aria-hidden="true">
            <div className="sx-home-skeleton-lead">
              <div className="sx-home-skeleton-cover" />
              <div className="sx-home-skeleton-lead-body">
                <div className="sx-home-skeleton-bar sx-home-skeleton-title" />
                <div className="sx-home-skeleton-bar sx-home-skeleton-meta" />
                <div className="sx-home-skeleton-bar sx-home-skeleton-steps" />
                <div className="sx-home-skeleton-pill" />
              </div>
            </div>
          </Island>

          {showAccountTiles && (
            <LearningStatsIsland
              stats={learningStats}
              state="loading"
              onOpenProfile={() => onNavigate('/profile')}
            />
          )}

          <Island className="sx-home-row-section sx-home-skeleton-lane-primary" aria-hidden="true">
            <div className="sx-home-skeleton-heading" />
            <ul className="sx-home-card-list" role="list" data-lane="true">
              {[0, 1, 2, 3, 4].map(idx => (
                <li key={idx} className="sx-home-card-item">
                  <div className="sx-home-skeleton-card-cover" />
                  <div className="sx-home-skeleton-card-line" />
                  <div className="sx-home-skeleton-card-line sx-home-skeleton-card-line-short" />
                </li>
              ))}
            </ul>
          </Island>

          <Island className="sx-home-row-section sx-home-skeleton-lane-secondary" aria-hidden="true">
            <div className="sx-home-skeleton-heading" />
            <ul className="sx-home-card-list" role="list" data-lane="true">
              {[0, 1, 2, 3, 4].map(idx => (
                <li key={idx} className="sx-home-card-item">
                  <div className="sx-home-skeleton-card-cover" />
                  <div className="sx-home-skeleton-card-line" />
                </li>
              ))}
            </ul>
          </Island>
        </div>
      ) : (
        <div className="sx-home-loading-reveal">
          {viewModel.lead.kind === 'lesson' ? (() => {
            const { course, verb, unavailableOffline, loadError } = viewModel.lead
            const lessonPath = `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(course.nextLessonId)}`
            const showProgressLine = !loadError && verb === 'Continue'
            const animateFromPercent =
              finishTransition &&
              finishTransition.courseId === course.id &&
              course.totalLessons > 0
                ? Math.round((finishTransition.prevCompletedCount / course.totalLessons) * 100)
                : null

            const leadAriaLabel = loadError
              ? `Try again. This course didn't load. Your progress in it is safe.`
              : unavailableOffline
                ? `${course.nextLessonTitle}. ${course.name}. Needs a connection.`
                : `${verb} ${course.nextLessonTitle}. ${course.name}, lesson ${course.nextLessonNumber} of ${course.totalLessons}.`

            const activateLead = () => {
              if (unavailableOffline) return
              if (loadError) {
                setLeadRetried(true)
                setRetryNonce(n => n + 1)
                return
              }
              void openLesson(course)
            }

            return (
              <Island
                as="div"
                className="sx-home-island-lead sx-home-lead-wrap"
                data-testid="home-continue-island"
              >
                <a
                  href={unavailableOffline || loadError ? undefined : `#${lessonPath}`}
                  className="sx-home-lead"
                  aria-label={leadAriaLabel}
                  aria-disabled={unavailableOffline || undefined}
                  data-skip-target="true"
                  data-testid="home-lead"
                  data-verb={loadError ? 'Try again' : verb}
                  onClick={event => {
                    if (unavailableOffline) {
                      event.preventDefault()
                      return
                    }
                    if (loadError) {
                      event.preventDefault()
                      activateLead()
                      return
                    }
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    activateLead()
                  }}
                  onKeyDown={event => handleSpaceActivate(event, unavailableOffline, activateLead)}
                >
                  <div className="sx-home-lead-cover-col">
                    <CourseCover
                      course={loadError ? { ...course, loadFailed: true } : course}
                      isOffline={unavailableOffline}
                      size="lead"
                      showBadgeSlot={false}
                      showProgressLine={showProgressLine}
                      animateFromPercent={animateFromPercent}
                    />
                  </div>

                  <div className="sx-home-lead-body">
                    <div className="sx-lead-title-stage">
                      {finishTransition && finishTransition.courseId === course.id && !loadError && (
                        <span
                          className="sx-lead-lesson-title sx-lead-lesson-title-prev"
                          aria-hidden="true"
                        >
                          {finishTransition.prevLessonTitle}
                        </span>
                      )}
                      <h2
                        className={`sx-lead-lesson-title${finishTransition && finishTransition.courseId === course.id && !loadError ? ' is-rolling-in' : ''}`}
                        title={loadError ? "This course didn't load" : course.nextLessonTitle}
                        data-testid="home-lead-title"
                      >
                        {loadError ? "This course didn't load" : course.nextLessonTitle}
                      </h2>
                    </div>

                    {loadError ? (
                      <span className="sx-lead-meta" data-testid="home-lead-meta">
                        Your progress in it is safe.
                      </span>
                    ) : unavailableOffline ? (
                      <span className="sx-lead-meta" data-testid="home-lead-meta">
                        Needs a connection
                      </span>
                    ) : (
                      <span
                        className="sx-lead-meta"
                        title={`${course.name}, lesson ${course.nextLessonNumber} of ${course.totalLessons}`}
                        data-testid="home-lead-meta"
                      >
                        <span className="sx-lead-meta-course">{course.name}</span>
                        <span className="sx-lead-meta-pos">
                          , lesson {course.nextLessonNumber} of {course.totalLessons}
                        </span>
                      </span>
                    )}

                    {!loadError && !unavailableOffline && (
                      <LessonSteps
                        total={course.totalLessons}
                        done={course.completedLessons}
                        hue={course.hue}
                        animate={Boolean(finishTransition && finishTransition.courseId === course.id)}
                      />
                    )}

                    <span
                      className="sx-lead-filled-word"
                      aria-hidden="true"
                      data-unavailable={unavailableOffline || undefined}
                      data-testid="home-lead-verb"
                    >
                      {openingLead ? (
                        <span className="sx-lead-spinner" data-testid="home-lead-spinner" />
                      ) : loadError ? (
                        'Try again'
                      ) : (
                        verb
                      )}
                    </span>
                  </div>
                </a>
              </Island>
            )
          })() : (() => {
            const { variant } = viewModel.lead
            if (variant === 'all-finished-with-try-next') {
              return (
                <Island
                  className="sx-home-state-block"
                  data-testid="home-state-all-finished"
                >
                  <p className="sx-home-state-heading">
                    You&apos;ve finished every course in your Library
                  </p>
                  <p className="sx-home-state-copy">Pick another below, or add one.</p>
                  <div className="sx-home-state-actions">
                    <a
                      href="#/add"
                      className="sx-site-btn-primary sx-pressable"
                      data-skip-target="true"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/add')
                      }}
                    >
                      Add a course
                    </a>
                  </div>
                </Island>
              )
            }
            if (variant === 'all-finished-none') {
              return (
                <Island
                  className="sx-home-state-block"
                  data-testid="home-state-all-finished-none"
                >
                  <p className="sx-home-state-heading">
                    You&apos;ve finished every course in your Library
                  </p>
                  <p className="sx-home-state-copy">
                    Any of them can be done again from your Library.
                  </p>
                  <div className="sx-home-state-actions">
                    <a
                      href="#/library"
                      className="sx-site-btn-primary sx-pressable"
                      data-skip-target="true"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/library')
                      }}
                    >
                      Open your Library
                    </a>
                  </div>
                </Island>
              )
            }
            if (variant === 'empty-library' && resolvedMode === 'signed-out') {
              // Signed out with nothing saved: a calm way in, to a course and
              // its first lesson (owner, 2026-12-08). No sign-in prompt here.
              return (
                <Island
                  className="sx-home-state-block sx-home-first-steps"
                  data-testid="home-state-first-course"
                >
                  <p className="sx-home-state-heading">Your first course starts here</p>
                  {/* Three short steps; the first is where to begin. */}
                  <ol className="sx-home-steps" aria-label="How to start" data-testid="home-first-steps">
                    {FIRST_STEPS.map((step, i) => (
                      <li
                        key={step}
                        className="sx-home-step"
                        data-current={i === 0 || undefined}
                        style={{ ['--i' as string]: i } as CSSProperties}
                      >
                        <span className="sx-home-step-num" aria-hidden="true">
                          {i + 1}
                        </span>
                        <span className="sx-home-step-text">{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="sx-home-state-actions">
                    <a
                      href="#/add"
                      className="sx-site-btn-primary sx-pressable"
                      data-skip-target="true"
                      data-testid="home-first-course-add"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/add')
                      }}
                    >
                      Find a course
                    </a>
                    <a
                      href="#/library"
                      className="sx-home-quiet-btn sx-pressable"
                      data-testid="home-first-course-library"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/library')
                      }}
                    >
                      Open your Library
                    </a>
                  </div>
                </Island>
              )
            }
            if (variant === 'empty-library') {
              return (
                <Island
                  className="sx-home-state-block"
                  data-testid="home-state-empty-library"
                >
                  <p className="sx-home-state-heading">No courses yet</p>
                  <p className="sx-home-state-copy">
                    Add one to start. It is kept in your Library.
                  </p>
                  <div className="sx-home-state-actions">
                    <a
                      href="#/add"
                      className="sx-site-btn-primary sx-pressable"
                      data-skip-target="true"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/add')
                      }}
                    >
                      Add a course
                    </a>
                  </div>
                </Island>
              )
            }
            return (
              <Island
                className="sx-home-state-block"
                role="alert"
                data-testid="home-state-load-error"
              >
                <p className="sx-home-state-heading">Your courses didn&apos;t load</p>
                <p className="sx-home-state-copy">
                  Nothing is lost. They are still saved on this device.
                </p>
                <div className="sx-home-state-actions">
                  <button
                    type="button"
                    className="sx-site-btn-primary sx-pressable"
                    data-skip-target="true"
                    onClick={() => {
                      setLoadingTimedOut(false)
                      setRetryNonce(n => n + 1)
                      setProgressRev(n => n + 1)
                    }}
                  >
                    Try again
                  </button>
                  <a
                    href="#/library"
                    className="sx-home-quiet-btn sx-pressable"
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      onNavigate('/library')
                    }}
                  >
                    Open your Library
                  </a>
                </div>
              </Island>
            )
          })()}

          {/* Extension slot 1: after lead */}
          <Slot id="home.after-lead@1" model={{}} className="sx-home-slot" />

          {/* Island 3: Also in progress */}
          {renderCourseRow({
            testId: 'home-also-in-progress',
            headingId: 'sx-home-also-heading',
            heading: 'Also in progress',
            courses: viewModel.alsoInProgress,
            totalCount: viewModel.alsoInProgressTotal,
            kind: 'in-progress',
            showSeeAll: viewModel.hasMoreInProgress,
            seeAllPath: '/library?show=in-progress',
            seeAllAriaLabel: 'See all courses in progress',
          })}

          {/* Island 4: Your progress stats island with the big circle */}
          {showAccountTiles && (!effectiveLoadError || fixture?.statsState) && (
            <LearningStatsIsland
              stats={learningStats}
              state={resolvedStatsState}
              onRetry={() => {
                setStatsRetried(true)
                setProgressRev(n => n + 1)
              }}
              onOpenProfile={() => onNavigate('/profile')}
            />
          )}

          {/* Island 5: Not started OR Try next (never both) */}
          {viewModel.lastRowKind === 'not-started' &&
            renderCourseRow({
              testId: 'home-not-started',
              headingId: 'sx-home-not-started-heading',
              heading: 'Not started',
              courses: viewModel.lastRowCourses,
              totalCount: viewModel.lastRowTotal,
              kind: 'not-started',
              showSeeAll: viewModel.lastRowShowSeeAll,
              seeAllPath: '/library?show=not-started',
              seeAllAriaLabel: 'See all courses not started',
            })}

          {viewModel.lastRowKind === 'try-next' &&
            renderCourseRow({
              testId: 'home-try-next',
              headingId: 'sx-home-try-next-heading',
              heading: 'Try next',
              courses: viewModel.lastRowCourses,
              totalCount: viewModel.lastRowTotal,
              kind: 'try-next',
              showSeeAll: viewModel.lastRowShowSeeAll,
              seeAllPath: '/add',
              seeAllAriaLabel: 'See all courses you can add',
            })}
        </div>
      )}
      </Part>

      {/* Extension slot 2: end of Home */}
      <Slot id="home.end@1" model={{}} className="sx-home-slot" />

      {/* Notice when opening a lesson fails */}
      {leadNotice && (
        <div className="sx-home-notice" role="status" data-testid="home-lesson-notice">
          <span>{leadNotice.lessonName} didn&apos;t open</span>
          <button
            type="button"
            className="sx-home-notice-action"
            onClick={() => {
              if (viewModel.lead.kind === 'lesson') {
                void openLesson(viewModel.lead.course)
              }
            }}
          >
            Try again
          </button>
          <button
            type="button"
            className="sx-home-notice-close"
            aria-label="Close"
            onClick={() => setLeadNotice(null)}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
