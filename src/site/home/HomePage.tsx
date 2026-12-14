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
import { ArrowRight, BookPlus } from 'lucide-react'
import { ClassroomMotif, InteractiveLessonMotif } from '../v3/V3Icons'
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
import {
  buildHomeViewModel,
  siteCourseToHomeItem,
  isCourseInProgress,
  readInstalledHomeCourses,
  type HomeCourseItem,
} from './homeData'
import { HomeSema } from './HomeSema'
import { CourseGround, LessonSteps, courseColorVars } from './HomeDecor'
import { Key, PressFace, PressName } from '../ui/key'
import { getAllJoinedActiveClasses, useStudentState } from '../v3/studentStore'
import { allCourseIdsOfClass } from '../v3/demoData'
import { AddClassSheet } from '../school/AddClassSheet'
import { installOfficialCourseById } from '../v3/installCourse'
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

  // Next Up comes from your classes first (EXPERIENCE.md section 7), in your class order.
  const student = useStudentState()
  const classCourses = useMemo(() => {
    if (fixture || student.mode !== 'school') return []
    const installed = new Map(liveCourses.map(c => [c.id, c]))
    const known = new Map(availableCourses.map(c => [c.id, c]))
    const seen = new Set<string>()
    const items: HomeCourseItem[] = []
    for (const cls of getAllJoinedActiveClasses(student)) {
      for (const id of allCourseIdsOfClass(cls)) {
        if (seen.has(id)) continue
        seen.add(id)
        const mine = installed.get(id)
        if (mine) items.push(mine)
        else {
          const course = known.get(id)
          if (course) items.push(siteCourseToHomeItem(course, false))
        }
      }
    }
    return items
  }, [fixture, student, liveCourses, availableCourses])
  const [joinOpen, setJoinOpen] = useState(false)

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
        classCourses,
        offline,
        loadError: effectiveLoadError,
      }),
    [liveCourses, classCourses, offline, effectiveLoadError],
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
    if (resolvedSignedIn && !recency.firstLessonDay && !hasAnyProgress && liveCourses.length > 0) {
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

      // A class's course is added to this device the first time it is opened.
      if (!course.inLibrary && !installOfficialCourseById(course.id)) {
        logWarn('course', 'course.class_install_failed', `${course.name} could not be added.`, { courseId: course.id })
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
    if (viewModel.lead.kind === 'state' && viewModel.lead.variant === 'empty-library') {
      return 'Pick a lesson or join your school to begin.'
    }
    if (viewModel.lead.kind === 'state' && viewModel.lead.variant === 'all-finished-none') {
      return 'Every lesson you have is finished.'
    }
    if (inProgressCount > 0) {
      return 'Pick up where you left off.'
    }
    return 'Pick a lesson to start.'
  }, [quietGreetingLine, viewModel.lead, inProgressCount])

  const isEmptyState = !isFixtureLoading && viewModel.lead.kind === 'state' && viewModel.lead.variant === 'empty-library'

  const greetingText = isEmptyState
    ? resolvedSignedIn && resolvedFirstName
      ? `Welcome, ${resolvedFirstName}`
      : 'Welcome to Syntax'
    : resolvedSignedIn && resolvedFirstName
      ? `Welcome Back, ${resolvedFirstName}`
      : 'Welcome Back'

  // Which dashboard arrangement the tiles take (see home.css, "Dashboard grid").
  const homeLayout = isFixtureLoading
    ? 'loading'
    : viewModel.lead.kind !== 'lesson'
      ? 'state'
      : 'full'

  const isFirstStep = !isFixtureLoading && viewModel.lead.kind === 'state' && viewModel.lead.variant === 'empty-library'
  const isBrandNewVisit = isFirstStep && !student.onboardingDone && !resolvedSignedIn

  const lookingAtStateButton = !isFixtureLoading && viewModel.lead.kind === 'state'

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
                  : `${course.name}. Not started.`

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
      data-first-step={isFirstStep || undefined}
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
                    <span className="sx-lead-eyebrow" data-testid="home-next-up">Next Up</span>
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
            if (variant === 'all-finished-none') {
              return (
                <Island
                  className="sx-home-state-block"
                  data-testid="home-state-all-finished-none"
                >
                  <p className="sx-home-state-heading">
                    You&apos;ve Finished Every Lesson You Have
                  </p>
                  <p className="sx-home-state-copy">
                    Revisit any finished lesson anytime, or add a new one.
                  </p>
                  <div className="sx-home-state-actions">
                    <Key width="words" data-skip-target="true" data-testid="home-all-finished-add" onClick={() => onNavigate('/add')}>
                      <BookPlus size={20} strokeWidth={2.25} aria-hidden="true" />
                      Add a Lesson
                    </Key>
                  </div>
                </Island>
              )
            }
            if (variant === 'empty-library') {
              return (
                <Island
                  className="sx-home-state-block sx-home-first-steps"
                  data-testid="home-first-step"
                >
                  <div className="sx-home-empty-head">
                    <h2 className="sx-home-state-heading">Start Learning by Doing</h2>
                    <p className="sx-home-state-copy">
                      Add a lesson on your own, or connect your school to see your classes.
                    </p>
                  </div>

                  <div className="sx-home-first-step-keys">
                    <button
                      type="button"
                      className="sx-key-choice sx-home-start-tile is-primary"
                      data-skip-target="true"
                      data-testid="home-first-step-add"
                      onClick={() => {
                        logInfo('home', 'home.first_step', 'Chose Add a Lesson as the first step.', { choice: 'add-lesson' })
                        onNavigate('/add')
                      }}
                    >
                      <span className="sx-home-start-ico" aria-hidden="true">
                        <InteractiveLessonMotif size={28} />
                      </span>
                      <span className="sx-home-start-copy">
                        <span className="sx-home-start-title">Add a Lesson</span>
                        <span className="sx-home-start-sub">Math, science, and logic</span>
                      </span>
                      <ArrowRight size={17} strokeWidth={2.3} className="sx-home-start-arrow" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="sx-key-choice sx-home-start-tile"
                      data-testid="home-first-step-join"
                      onClick={() => {
                        logInfo('home', 'home.first_step', 'Chose Join Your School as the first step.', { choice: 'join-school' })
                        setJoinOpen(true)
                      }}
                    >
                      <span className="sx-home-start-ico" aria-hidden="true">
                        <ClassroomMotif size={28} />
                      </span>
                      <span className="sx-home-start-copy">
                        <span className="sx-home-start-title">Join Your School</span>
                        <span className="sx-home-start-sub">Classes, teachers, and stream</span>
                      </span>
                      <ArrowRight size={17} strokeWidth={2.3} className="sx-home-start-arrow" aria-hidden="true" />
                    </button>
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
                    Try Again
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
                    Open Your Library
                  </a>
                </div>
              </Island>
            )
          })()}

          {/* Extension slot 1: after lead */}
          <Slot id="home.after-lead@1" model={{}} className="sx-home-slot" />

          {/* Your Progress: shown intentionally even with 0 lessons finished (except signed-out brand new visit). */}
          {showAccountTiles && !isBrandNewVisit && (!effectiveLoadError || fixture?.statsState) && (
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
          {/* Try Next: installed courses you have not started. */}
          {viewModel.rowKind === 'try-next' &&
            renderCourseRow({
              testId: 'home-try-next',
              headingId: 'sx-home-try-next-heading',
              heading: 'Try Next',
              courses: viewModel.row,
              totalCount: viewModel.rowTotal,
              kind: 'try-next',
              seeAllPath: '/library',
              seeAllAriaLabel: 'See all your lessons',
            })}

          {/* When a new learner has zero lessons yet, fill the bottom row with real 3D starter lessons instead of empty space. */}
          {isEmptyState && !fixture && availableCourses.length > 0 && (
            <Island
              className="sx-home-row-section"
              aria-labelledby="sx-home-starter-row-heading"
              data-testid="home-starter-row"
            >
              <div className="sx-home-row-header">
                <div className="sx-home-row-heading-wrap">
                  <h2 id="sx-home-starter-row-heading" className="sx-home-row-heading">
                    Start With a Lesson
                  </h2>
                </div>
                <a
                  href="#/add"
                  className="sx-home-see-all sx-pressable"
                  aria-label="Browse all lessons"
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onNavigate('/add')
                  }}
                >
                  Browse All
                </a>
              </div>

              <ul className="sx-home-up-list" role="list" data-count={Math.min(5, availableCourses.length)}>
                {availableCourses.slice(0, 5).map(course => {
                  const firstLessonId = course.lessons[0]?.id
                  const targetPath = firstLessonId
                    ? `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(firstLessonId)}`
                    : `/course/${encodeURIComponent(course.id)}`
                  const openStarter = () => {
                    installOfficialCourseById(course.id)
                    onNavigate(targetPath)
                  }
                  return (
                    <li key={course.id}>
                      <PressFace
                        href={`#${targetPath}`}
                        className="sx-home-up"
                        style={courseColorVars(course.cover.hue)}
                        aria-label={`Start ${course.name}. ${course.lessons.length} steps.`}
                        data-testid={`starter-course-card-${course.id}`}
                        onClick={event => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                          event.preventDefault()
                          openStarter()
                        }}
                        onKeyDown={event => handleSpaceActivate(event, false, openStarter)}
                      >
                        <span className="sx-home-up-art">
                          {hasCourseObject(course.id) ? (
                            <>
                              <CourseGround courseId={course.id} />
                              <CourseObject courseId={course.id} className="sx-home-up-object" />
                            </>
                          ) : (
                            <CourseCover
                              course={siteCourseToHomeItem(course, false)}
                              isOffline={offline}
                              size="card"
                              showBadgeSlot={false}
                              showProgressLine={false}
                            />
                          )}
                        </span>
                        <span className="sx-home-up-words">
                          <h3 className="sx-course-card-name">
                            <PressName>{course.name}</PressName>
                          </h3>
                          <span className="sx-course-card-meta">
                            {course.subject ? `${course.subject} · ${course.lessons.length} steps` : `${course.lessons.length} steps`}
                          </span>
                        </span>
                      </PressFace>
                    </li>
                  )
                })}
              </ul>
            </Island>
          )}
        </div>
      )}
      </Part>

      <AddClassSheet
        open={joinOpen}
        initialSchoolId={null}
        showSema={showSema}
        onClose={() => setJoinOpen(false)}
        onAdded={() => {
          setJoinOpen(false)
          logInfo('home', 'home.school_joined', 'Joined a school from the first step.', {})
        }}
      />

      {/* Extension slot 2: end of Home */}
      <Slot id="home.end@1" model={{}} className="sx-home-slot" />

    </div>
  )
}
