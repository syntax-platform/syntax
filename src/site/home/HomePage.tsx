import type { ActivityViewState } from '../ui/activity/ActivityTimeline'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { Plus, Users } from 'lucide-react'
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
import type { ProgressStatsState } from '../components/ProgressDonut'
import { logError, logInfo, logWarn } from '../core/log'
import { dismissNotice, notify } from '../notice/notify'
import { Part, Slot } from '../slots/Part'
import type { HomeIslandModel } from '../slots/targets'
import { Island } from '../ui/island'
import { CountMark } from '../ui/countMark'
import {
  buildHomeViewModel,
  buildTryNextCandidates,
  isCourseInProgress,
  readInstalledHomeCourses,
  type HomeCourseItem,
} from './homeData'
import { HomeSema } from './HomeSema'
import { CourseGround, LessonSteps, courseColorVars } from './HomeDecor'
import { PressFace, PressName, Key } from '../ui/key'
import { Dialog } from '../ui/dialog'
import { Sema } from '../sema/Sema'
import { HomeProgress } from './HomeProgress'
import { CourseObject, hasCourseObject } from '../course/pictures'
import type { AccountMode } from '../account/accountState'
import './home.css'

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
  /** False while Home is hidden inside KeepAlivePane, so Home's required popup never covers another route. */
  active?: boolean
  onNavigate: (path: string) => void
  onOpenLesson?: (courseId: string, lessonId: string) => Promise<void> | void
  fixture?: HomeStateFixture
  samplesOverride?: boolean
  showSema?: boolean
}

const DEFAULT_LOAD_TIMEOUT_MS = 8000
const LESSON_FAILED_NOTICE_ID = 'home-lesson-failed'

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
  active = true,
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
  // The latest openLesson, so a notice's "Try Again" always runs the current one.
  const openLessonRef = useRef<((course: HomeCourseItem) => Promise<void>) | null>(null)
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

  // 8-second loading timeout -> "Your Courses didn't load" (home.md section 7.4)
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
        groupBy: 'subject',
        todayKey: fixture?.todayKey,
      }),
    [liveCourses, activityRecordsForStats, fixture?.todayKey],
  )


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
      dismissNotice(LESSON_FAILED_NOTICE_ID)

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
          notify(`${course.nextLessonTitle} didn't open`, {
            id: LESSON_FAILED_NOTICE_ID,
            source: 'home-lead',
            testId: 'home-lesson-notice',
            tone: 'error',
            action: {
              label: 'Try Again',
              onPress: () => void openLessonRef.current?.(course),
            },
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
  openLessonRef.current = openLesson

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
      ? `Welcome Back, ${resolvedFirstName}`
      : resolvedMode === 'signed-out' && liveCourses.length === 0 && !isFixtureLoading
        ? 'Welcome to Syntax'
        : 'Welcome Back'

  // Which dashboard arrangement the tiles take (see home.css, "Dashboard grid").
  const homeLayout = isFixtureLoading
    ? 'loading'
    : viewModel.lead.kind !== 'lesson'
      ? 'state'
      : 'full'

  const lookingAtStateButton = !isFixtureLoading && viewModel.lead.kind === 'state'
  const showNoDataPopup =
    active &&
    !isFixtureLoading &&
    !effectiveLoadError &&
    resolvedMode === 'signed-in' &&
    liveCourses.length === 0

  const loggedNoDataPopupRef = useRef(false)
  useEffect(() => {
    if (showNoDataPopup && !loggedNoDataPopupRef.current) {
      loggedNoDataPopupRef.current = true
      logInfo('home', 'home.no_data_popup_shown', 'Opened the required first-step popup for an empty account.')
    }
    if (!showNoDataPopup) {
      loggedNoDataPopupRef.current = false
    }
  }, [showNoDataPopup])

  function renderCourseRow(options: {
    testId: string
    headingId: string
    heading: string
    courses: HomeCourseItem[]
    totalCount: number
    kind: 'next-up' | 'try-next'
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
          {options.totalCount > options.courses.length && (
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
              See All
            </a>
          )}
        </div>

        <ul className="sx-home-up-list" role="list" data-count={options.courses.length}>
          {options.courses.map(course => {
            const cardUnavailable = offline && Boolean(course.needsConnection)
            const coursePath = `/course/${encodeURIComponent(course.id)}`
            const showProgress = options.kind === 'next-up' && isCourseInProgress(course)

            const quietLine = cardUnavailable
              ? 'Needs a connection'
              : showProgress
                ? `Lesson ${course.nextLessonNumber} of ${course.totalLessons}`
                : `${course.totalLessons} lessons`

            const ariaLabel = cardUnavailable
              ? `${course.name}. Needs a connection.`
              : showProgress
                ? `${course.name}. ${course.completedLessons} of ${course.totalLessons} lessons finished.`
                : options.kind === 'next-up'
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
              <li key={course.id}>
                <PressFace
                  href={cardUnavailable ? undefined : `#${coursePath}`}
                  className="sx-home-up"
                  style={courseColorVars(course.hue)}
                  aria-label={ariaLabel}
                  aria-disabled={cardUnavailable || undefined}
                  tabIndex={cardUnavailable ? -1 : undefined}
                  data-testid={`course-card-${course.id}`}
                  onClick={onCardClick}
                  onKeyDown={event => handleSpaceActivate(event, cardUnavailable, navigateCourse)}
                >
                  <span className="sx-home-up-art">
                    {hasCourseObject(course.id) ? (
                      <>
                        <CourseGround courseId={course.id} />
                        <CourseObject courseId={course.id} className="sx-home-up-object" />
                      </>
                    ) : (
                      <CourseCover course={course} isOffline={offline} size="card" showBadgeSlot={false} showProgressLine={false} />
                    )}
                  </span>
                  <span className="sx-home-up-words">
                    <h3 className="sx-course-card-name"><PressName>{course.name}</PressName></h3>
                    <span className="sx-course-card-meta">{quietLine}</span>
                    {showProgress && (
                      <LessonSteps total={course.totalLessons} done={course.completedLessons} />
                    )}
                  </span>
                </PressFace>
              </li>
            )
          })}
          {options.kind === 'next-up' && options.courses.length < 5 && (
            <li>
              <PressFace
                href="#/add"
                className="sx-home-up sx-home-up-add"
                data-testid="home-add-course"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate('/add')
                }}
              >
                <span className="sx-home-up-art">
                  <Plus size={24} strokeWidth={2.25} aria-hidden="true" />
                </span>
                <span className="sx-home-up-words">
                  <h3 className="sx-course-card-name"><PressName>Add a Course</PressName></h3>
                  <span className="sx-course-card-meta">From Syntax, or one you make</span>
                </span>
              </PressFace>
            </li>
          )}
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
                    <HomeSema
                      lookingAtStateButton={lookingAtStateButton}
                      prominent={resolvedMode === 'signed-out'}
                    />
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
            </>
          )}
        </Island>
      </Part>

      {/* Owner, 2026-12-09: the streak is off Home for now; Welcome takes its room. */}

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
            <HomeProgress
              stats={learningStats}
              state="loading"
              onOpenProfile={() => onNavigate('/profile')}
            />
          )}

          <Island className="sx-home-row-section sx-home-skeleton-lane-primary" aria-hidden="true">
            <div className="sx-home-skeleton-heading" />
            <ul className="sx-home-up-list" role="list">
              {[0, 1, 2, 3].map(idx => (
                <li key={idx} className="sx-home-up sx-home-up-waiting">
                  <div className="sx-home-skeleton-card-cover" />
                  <div className="sx-home-up-words">
                    <div className="sx-home-skeleton-card-line" />
                    <div className="sx-home-skeleton-card-line sx-home-skeleton-card-line-short" />
                  </div>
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
                style={courseColorVars(course.hue)}
              >
                <PressFace
                  feel="lean"
                  href={unavailableOffline || loadError ? undefined : `#${lessonPath}`}
                  className="sx-home-lead"
                  aria-label={leadAriaLabel}
                  aria-disabled={unavailableOffline || undefined}
                  data-skip-target="true"
                  data-testid="home-lead"
                  data-verb={loadError ? 'Try Again' : verb}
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
                  <CourseGround courseId={course.id} />
                  {hasCourseObject(course.id) ? (
                    <CourseObject courseId={course.id} className="sx-home-lead-object" />
                  ) : (
                    <span className="sx-home-lead-cover-col">
                      <CourseCover
                        course={loadError ? { ...course, loadFailed: true } : course}
                        isOffline={unavailableOffline}
                        size="lead"
                        showBadgeSlot={false}
                        showProgressLine={false}
                      />
                    </span>
                  )}

                  <span className="sx-home-lead-body">
                    <span className="sx-lead-meta">
                      <span className="sx-lead-filled-word" data-unavailable={unavailableOffline || undefined} data-testid="home-lead-verb">
                        {openingLead ? (
                          <span className="sx-lead-spinner" data-testid="home-lead-spinner" />
                        ) : loadError ? (
                          'Try Again'
                        ) : (
                          verb
                        )}
                      </span>
                      <i aria-hidden="true" />
                      <span className="sx-lead-meta-course" data-testid="home-lead-meta">
                        {loadError ? 'Your progress in it is safe.' : unavailableOffline ? 'Needs a connection' : course.name}
                      </span>
                    </span>

                    <span className="sx-lead-title-stage">
                      {finishTransition && finishTransition.courseId === course.id && !loadError && (
                        <span className="sx-lead-lesson-title sx-lead-lesson-title-prev" aria-hidden="true">
                          {finishTransition.prevLessonTitle}
                        </span>
                      )}
                      <h2
                        className={`sx-lead-lesson-title${finishTransition && finishTransition.courseId === course.id && !loadError ? ' is-rolling-in' : ''}`}
                        data-testid="home-lead-title"
                      >
                        <PressName>{loadError ? "This course didn't load" : course.nextLessonTitle}</PressName>
                      </h2>
                    </span>

                    {!loadError && (
                      <span className="sx-lead-progress">
                        <span className="sx-lead-meta-pos" data-testid="home-lead-pos">
                          Lesson {course.nextLessonNumber} of {course.totalLessons}
                        </span>
                        <LessonSteps
                          total={course.totalLessons}
                          done={course.completedLessons}
                          animate={Boolean(finishTransition && finishTransition.courseId === course.id)}
                        />
                      </span>
                    )}
                  </span>
                </PressFace>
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
                    <Key
                      href="#/add"
                      tone="ink"
                      width="words"
                      size="small"
                      data-skip-target="true"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/add')
                      }}
                    >
                      Add a Course
                    </Key>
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
                    <Key
                      href="#/library"
                      tone="ink"
                      width="words"
                      size="small"
                      data-skip-target="true"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/library')
                      }}
                    >
                      Open Your Library
                    </Key>
                  </div>
                </Island>
              )
            }
            if (variant === 'empty-library') {
              return (
                <Island
                  className="sx-home-state-block sx-home-no-courses"
                  data-testid="home-state-empty-library"
                >
                  <p className="sx-home-state-heading">No Courses Inside</p>
                  <p className="sx-home-state-copy">
                    {resolvedMode === 'signed-out'
                      ? 'Add a class or add a course to start learning. Your progress is saved on this device.'
                      : 'Add a class or add a course to start learning.'}
                  </p>
                  <div className="sx-home-state-actions">
                    <Key
                      href="#/library"
                      tone="ink"
                      width="words"
                      size="small"
                      data-skip-target="true"
                      data-testid="home-empty-add-class"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/library')
                      }}
                    >
                      <Users size={16} strokeWidth={2} aria-hidden="true" />
                      Add a Class
                    </Key>
                    <Key
                      href="#/add"
                      tone="quiet"
                      width="words"
                      size="small"
                      data-testid="home-empty-add-course"
                      onClick={event => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        onNavigate('/add')
                      }}
                    >
                      <Plus size={16} strokeWidth={2} aria-hidden="true" />
                      Add a Course
                    </Key>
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
                <p className="sx-home-state-heading">Your Courses didn&apos;t load</p>
                <p className="sx-home-state-copy">
                  Nothing is lost. They are still saved on this device.
                </p>
                <div className="sx-home-state-actions">
                  <Key
                    tone="ink"
                    width="words"
                    size="small"
                    data-skip-target="true"
                    onClick={() => {
                      setLoadingTimedOut(false)
                      setRetryNonce(n => n + 1)
                      setProgressRev(n => n + 1)
                    }}
                  >
                    Try Again
                  </Key>
                  <Key
                    href="#/library"
                    tone="quiet"
                    width="words"
                    size="small"
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      onNavigate('/library')
                    }}
                  >
                    Open Your Library
                  </Key>
                </div>
              </Island>
            )
          })()}

          {/* Extension slot 1: after lead */}
          <Slot id="home.after-lead@1" model={{}} className="sx-home-slot" />

          {/* Your Progress: the ring and its subjects. The rest of the numbers live on Profile. */}
          {showAccountTiles && (!effectiveLoadError || fixture?.statsState) && (
            <HomeProgress
              stats={learningStats}
              state={resolvedStatsState}
              onRetry={() => {
                setStatsRetried(true)
                setProgressRev(n => n + 1)
              }}
              onOpenProfile={() => onNavigate('/profile')}
            />
          )}

          {/* The one row: the learner's other courses, or courses to add. */}
          {viewModel.rowKind === 'next-up'
            ? renderCourseRow({
                testId: 'home-next-up',
                headingId: 'sx-home-next-up-heading',
                heading: 'Next Up',
                courses: viewModel.row,
                totalCount: viewModel.rowTotal,
                kind: 'next-up',
                seeAllPath: '/library',
                seeAllAriaLabel: 'See all your courses',
              })
            : renderCourseRow({
                testId: 'home-try-next',
                headingId: 'sx-home-try-next-heading',
                heading: 'Try Next',
                courses: viewModel.row,
                totalCount: viewModel.rowTotal,
                kind: 'try-next',
                seeAllPath: '/add',
                seeAllAriaLabel: 'See all courses you can add',
              })}
        </div>
      )}
      </Part>

      {/* Extension slot 2: end of Home */}
      <Slot id="home.end@1" model={{}} className="sx-home-slot" />

      {/* Required first-step popup when a signed-in account has no courses yet. */}
      <Dialog
        open={showNoDataPopup}
        required={true}
        title="No Courses Inside"
        onClose={() => {}}
        describedById="home-no-data-desc"
        testId="home-no-data-dialog"
      >
        <div className="sx-home-nodata-body">
          {showSema && (
            <div className="sx-home-nodata-sema" aria-hidden="true">
              <Sema
                size={84}
                state="idle"
                expression="happy"
                shape="classic"
                skin="blueberry"
                showTail={true}
                interactive={false}
                decorative={true}
              />
            </div>
          )}
          <p id="home-no-data-desc" className="sx-dialog-body sx-home-nodata-copy">
            Your account starts empty. Add a class or add a course to begin learning.
          </p>
          <div className="sx-home-nodata-actions">
            <Key
              tone="ink"
              width="full"
              data-testid="home-nodata-add-class"
              onClick={() => onNavigate('/library')}
            >
              <Users size={18} strokeWidth={2} aria-hidden="true" />
              Add a Class
            </Key>
            <Key
              tone="quiet"
              width="full"
              data-testid="home-nodata-add-course"
              onClick={() => onNavigate('/add')}
            >
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              Add a Course
            </Key>
          </div>
        </div>
      </Dialog>

    </div>
  )
}
