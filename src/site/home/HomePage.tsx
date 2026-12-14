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
import { BookPlus } from 'lucide-react'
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
import { getAllJoinedActiveClasses, getJoinedSchools, useStudentState } from '../v3/studentStore'
import { DEMO_SCHOOLS, allCourseIdsOfClass, getDemoTeacher } from '../v3/demoData'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { classProgress, collectAssignments, dueSoonList, isDayOne, pickNextUp, type HomeAssignment } from './homeSchool'
import { ClassesTile, DueSoonTile, LessonPickerSheet, NewAccountStart, SchoolLine } from './HomeSchoolTiles'
import { isCourseFinished } from './homeData'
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
  const [pickOpen, setPickOpen] = useState(false)
  // Official lessons not on this device yet: the picker, the new account's stack and its Try a Lesson row.
  const lessonsToAdd = useMemo(
    () => availableCourses.filter(c => !liveCourses.some(l => l.id === c.id)),
    [availableCourses, liveCourses],
  )

  // The school half of Home (AGREED.md section 2): what your classes set, when it is due, how far along you are.
  const joinedSchools = getJoinedSchools(student)
  const school = useMemo(() => {
    if (fixture || student.mode !== 'school' || joinedSchools.length === 0) return null
    const classes = getAllJoinedActiveClasses(student)
    const byId = new Map<string, HomeCourseItem>()
    for (const c of availableCourses) byId.set(c.id, siteCourseToHomeItem(c, false))
    for (const c of liveCourses) byId.set(c.id, c)
    const assignments = collectAssignments(classes, byId)
    const usable = (c: HomeCourseItem) => !(offline && c.needsConnection)
    const pick = pickNextUp({ assignments, installed: liveCourses, usable })
    const due = dueSoonList(assignments, pick?.course.id ?? null)
    const progress = classProgress(classes, assignments)
    const dayOne = isDayOne(assignments, liveCourses)
    const dueThisWeek = new Set(
      assignments.filter(a => a.dueDays !== null && a.dueDays <= 7 && !isCourseFinished(a.course)).map(a => a.course.id),
    ).size
    // Try Next: lessons you have and have not started, never ones already on Home.
    const onHome = new Set<string>([...(pick ? [pick.course.id] : []), ...due.slice(0, 3).map(a => a.course.id)])
    const tryNext: HomeCourseItem[] = []
    for (const c of [...assignments.map(a => a.course), ...liveCourses]) {
      if (onHome.has(c.id) || isCourseFinished(c) || c.completedLessons > 0 || c.hasOpenedLesson) continue
      if (tryNext.some(t => t.id === c.id)) continue
      tryNext.push(c)
    }
    // Fewer than four: lessons not on this device yet fill the row, so it is never one tile in an empty box.
    const tryFill = tryNext.slice(0, 4)
    for (const c of lessonsToAdd) {
      if (tryFill.length >= 4) break
      if (onHome.has(c.id) || tryFill.some(t => t.id === c.id)) continue
      tryFill.push(siteCourseToHomeItem(c, false))
    }
    return { classes, assignments, pick, due, progress, dayOne, dueThisWeek, tryNext, tryFill, firstSchool: joinedSchools[0]! }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixture, student, liveCourses, availableCourses, lessonsToAdd, offline])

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

  const viewModel = useMemo(() => {
    const base = buildHomeViewModel({
      libraryCourses: liveCourses,
      classCourses,
      offline,
      loadError: effectiveLoadError,
    })
    if (!school || effectiveLoadError) return base
    if (school.pick) {
      const course = school.pick.course
      return {
        lead: {
          kind: 'lesson' as const,
          course,
          verb: (course.completedLessons > 0 || course.hasOpenedLesson ? 'Continue' : 'Start') as 'Continue' | 'Start',
          unavailableOffline: false,
          loadError: Boolean(course.loadFailed),
        },
        rowKind: school.tryFill.length > 0 ? ('try-next' as const) : null,
        row: school.tryFill,
        // See All (your Library) shows only when you have more of your own than the row holds.
        rowTotal: Math.max(school.tryNext.length, school.tryFill.length),
      }
    }
    if (school.assignments.length > 0 && base.lead.kind === 'state' && base.lead.variant === 'empty-library') {
      return { ...base, lead: { kind: 'state' as const, variant: 'all-finished-none' as const } }
    }
    return base
  }, [liveCourses, classCourses, offline, effectiveLoadError, school])
  const leadAssignment: HomeAssignment | null = school?.pick?.assignment ?? null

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
    // R15: no subtext by default. A new account with its first lessons needs no note about devices.
    void hasAnyProgress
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

  // One fact that is true today (designer-o.md 3.4), or nothing (R15: no subtext by default).
  const welcomeSummaryLine = useMemo(() => {
    if (quietGreetingLine) return quietGreetingLine
    if (viewModel.lead.kind === 'state' && viewModel.lead.variant === 'all-finished-none') {
      return 'All Caught Up'
    }
    if (school) {
      if (school.dueThisWeek > 0) return `${school.dueThisWeek} Due This Week`
    }
    if (viewModel.lead.kind === 'lesson') {
      const c = viewModel.lead.course
      if (c.totalLessons >= 2 && c.completedLessons * 2 >= c.totalLessons && c.completedLessons < c.totalLessons) {
        return `Halfway Through ${c.name}`
      }
    }
    return school ? 'Nothing Due' : ''
  }, [quietGreetingLine, viewModel.lead, school])
  void inProgressCount

  const isEmptyState = !isFixtureLoading && viewModel.lead.kind === 'state' && viewModel.lead.variant === 'empty-library'

  const firstVisit = isEmptyState || Boolean(school?.dayOne)
  const greetingText = firstVisit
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
  // No empty rings (designer-o.md 3.2): Your Progress shows once something is finished, or when a fixture asks for a state.
  const showProgressTile =
    !school &&
    showAccountTiles &&
    !isBrandNewVisit &&
    !isFirstStep &&
    (!effectiveLoadError || Boolean(fixture?.statsState)) &&
    (resolvedStatsState !== 'empty' || Boolean(fixture?.statsState))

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
      data-school={school ? 'true' : undefined}
      data-day-one={school?.dayOne || undefined}
      data-try={viewModel.rowKind === 'try-next' && viewModel.row.length > 0 && !school?.dayOne ? 'true' : undefined}
      data-progress={showProgressTile ? 'true' : undefined}
      data-account={resolvedMode}
    >
      {/* Welcome back island */}
      {!isFirstStep && (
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
                  {school?.dayOne ? (
                    <p className="sx-home-welcome-sub" data-testid="home-quiet-line">
                      <SchoolLine school={school.firstSchool} />
                    </p>
                  ) : welcomeSummaryLine ? (
                    <p className="sx-home-welcome-sub" data-testid="home-quiet-line">
                      {welcomeSummaryLine}
                    </p>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </Island>
      </Part>
      )}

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
              ? `Try again. This lesson didn't load. Your progress in it is safe.`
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
                    {leadAssignment && !loadError && (() => {
                      const teacher = getDemoTeacher(leadAssignment.cls.teacherId)
                      return (
                        <span className="sx-lead-class" data-testid="home-lead-class">
                          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={24} className="sx-lead-face" />
                          <span>{leadAssignment.cls.name} · {teacher.name}</span>
                          {leadAssignment.dueLabel && (
                            <span className="sx-lead-due" data-testid="home-lead-due">
                              {leadAssignment.dueDays === 0 ? 'Due Today' : leadAssignment.dueDays === 1 ? 'Due Tomorrow' : leadAssignment.dueLabel}
                            </span>
                          )}
                        </span>
                      )
                    })()}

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
                        <PressName>{loadError ? "This Lesson Didn't Load" : course.nextLessonTitle}</PressName>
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
                <NewAccountStart
                  greeting={greetingText}
                  showSema={showSema}
                  joinLabel={student.mode === 'school' && joinedSchools.length > 0 ? 'Add a Class' : 'Join Your School'}
                  school={joinedSchools[0] ?? DEMO_SCHOOLS[0]}
                  lessons={lessonsToAdd}
                  onJoin={() => {
                    logInfo('home', 'home.first_step', 'Chose Join Your School as the first step.', { choice: 'join-school' })
                    setJoinOpen(true)
                  }}
                  onPick={() => {
                    logInfo('home', 'home.first_step', 'Chose Pick Some Lessons as the first step.', { choice: 'pick-lessons' })
                    setPickOpen(true)
                  }}
                />
              )
            }
            return (
              <Island
                className="sx-home-state-block"
                role="alert"
                data-testid="home-state-load-error"
              >
                <p className="sx-home-state-heading">Your Lessons Didn&apos;t Load</p>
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
          {school && !effectiveLoadError && viewModel.lead.kind !== 'state' && (
            <DueSoonTile
              rows={school.due.slice(0, 3)}
              total={school.due.length}
              schoolPath={`/school/${encodeURIComponent(school.firstSchool.id)}`}
              onNavigate={onNavigate}
              onOpen={row => void openLesson(row.course)}
            />
          )}

          {school && !effectiveLoadError && school.progress.length > 0 && !isFirstStep && (
            <ClassesTile
              progress={school.progress}
              showRings={school.progress.some(p => p.done > 0)}
              onNavigate={onNavigate}
              onOpenCourse={courseId => onNavigate(`/course/${encodeURIComponent(courseId)}`)}
            />
          )}

          {showProgressTile && (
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
          {/* A new account: four lessons to show what Syntax is. Opening one adds it. */}
          {isFirstStep &&
            renderCourseRow({
              testId: 'home-new-try',
              headingId: 'sx-home-new-try-heading',
              heading: 'Try a Lesson',
              courses: lessonsToAdd.slice(0, 4).map(course => siteCourseToHomeItem(course, false)),
              totalCount: lessonsToAdd.length,
              kind: 'try-next',
              seeAllPath: '/add',
              seeAllAriaLabel: 'See all lessons you can add',
            })}

          {viewModel.rowKind === 'try-next' && !school?.dayOne &&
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

      <LessonPickerSheet
        open={pickOpen}
        lessons={lessonsToAdd}
        onClose={() => setPickOpen(false)}
        onBrowseAll={() => {
          setPickOpen(false)
          onNavigate('/add')
        }}
        onAdd={ids => {
          let added = 0
          for (const id of ids) if (installOfficialCourseById(id)) added += 1
          setPickOpen(false)
          setProgressRev(n => n + 1)
          logInfo('home', 'home.lessons_picked', `Added ${added} lessons from Home.`, { courseIds: ids, added })
        }}
      />

      {/* Extension slot 2: end of Home */}
      <Slot id="home.end@1" model={{}} className="sx-home-slot" />

    </div>
  )
}
