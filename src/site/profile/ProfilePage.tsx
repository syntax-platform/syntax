import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Download,
  HardDrive,
  LogOut,
  RefreshCw,
  Trash2,
  UserCog,
  Wrench,
} from 'lucide-react'
import { useAuthActions } from '../clerkAuth'
import { useCloudSync } from '../clerkSync'
import { ProgressDonut } from '../components/ProgressDonut'
import {
  computeLearningStats,
  deleteCourseProgress,
  finishedLessonCount,
  finishedLessonRecords,
  getDefaultSampleActivityRecords,
  readAllCourseProgress,
  readLocalLessonActivityRecords,
  siteCoursesToStatInputs,
  toLocalDayKey,
  useSiteCourses,
} from '../courses'
import { computeStreakStats, lastSevenDayCounts } from '../courses/streak'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { downloadSyntaxBackup } from '../search/searchData'
import { Sema } from '../sema/Sema'
import { useGlance, usePointerIdle } from '../sema/useGlance'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { Button } from '../ui/action'
import {
  ActivityByCoursePart,
  ActivityDailyPart,
  ActivityLessonsOverTimePart,
  ActivityProvider,
  ActivityRhythmPart,
  ActivitySessionsPart,
} from '../ui/activity/ActivityTimeline'
import { CourseCard } from '../ui/card'
import { CountMark } from '../ui/countMark'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader } from '../ui/island'
import { Lane } from '../ui/lane'
import { normalizeCategoryKey, resolveCategory } from '../ui/planet'
import { StateBlock } from '../ui/state'
import {
  formatBytes,
  measureLocalStorageBytes,
  type StudiedCategoryPlanet,
} from './ProfileOrbit'
import { AVATAR_PX, ProfileHero } from './ProfileHero'
import { leaveDemo, useAccountMode, useAccountState } from '../account/accountState'
import { ProfileIdentity } from './ProfileIdentity'
import type { PlanetCardData } from './ProfilePlanetCard'
import { ProfileSignedOut } from './ProfileSignedOut'
import './profile.css'

/** Browsers give a site about 5 MB of localStorage. */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024
const PHONE_MEDIA_QUERY = '(max-width: 767px)'
/**
 * The data moves into a right-hand column from 1120 px (owner, 2026-12-09,
 * the layout of #132 to #170). Below that the main column would be too narrow
 * for a full year of Learning activity, so the page is one column.
 */
const DESKTOP_TWO_COL_QUERY = '(min-width: 1120px)'

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia(query).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const update = () => setMatches(mq.matches)
    update()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update)
      return () => mq.removeEventListener('change', update)
    }
    mq.addListener(update)
    return () => mq.removeListener(update)
  }, [query])

  return matches
}

/**
 * The window's height with the browser's own bars shown (CSS `100svh`),
 * kept current on resize (0 where there is no window). On a phone the
 * address bar hides and shows as the page scrolls, which changes
 * `innerHeight` and fires resize mid-scroll; the small viewport height holds
 * still, so the orbit never resizes in steps while scrolling.
 */
export function stableViewportHeight(): number {
  if (typeof window === 'undefined') return 0
  const fallback = window.innerHeight
  if (typeof document === 'undefined' || !document.body) return fallback
  try {
    if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || !CSS.supports('height: 100svh')) return fallback
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none'
    document.body.appendChild(probe)
    const h = probe.getBoundingClientRect().height
    probe.remove()
    return h > 0 ? Math.round(h) : fallback
  } catch {
    return fallback
  }
}

function useViewportHeight(): number {
  const [height, setHeight] = useState<number>(stableViewportHeight)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => {
      const next = stableViewportHeight()
      setHeight(prev => (prev === next ? prev : next))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return height
}

export interface ProfilePageProps {
  prefs?: SitePrefs
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  /** Opens Sign in (the dialog on Dev, the account service elsewhere). */
  onRequestSignIn?: () => void
  samplesOverride?: boolean
}

/**
 * Signed out, Profile is its own page (ProfileSignedOut, owner 2026-12-08);
 * signed in and in the demo it is the full Profile below.
 */
export function ProfilePage(props: ProfilePageProps) {
  const mode = useAccountMode()
  // samplesOverride={true} is a test standing in for the demo account.
  if (mode === 'signed-out' && props.samplesOverride !== true) {
    return (
      <ProfileSignedOut
        prefs={props.prefs}
        onNavigate={props.onNavigate}
        onNotice={props.onNotice}
        onRequestSignIn={props.onRequestSignIn}
      />
    )
  }
  return <ProfileAccountPage {...props} />
}

function ProfileAccountPage({
  prefs = DEFAULT_SITE_PREFS,
  onNavigate,
  onNotice,
  samplesOverride,
}: ProfilePageProps) {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY)
  const isDesktopTwoCol = useMediaQuery(DESKTOP_TWO_COL_QUERY)
  const viewportHeight = useViewportHeight()
  const [heroVisible, setHeroVisible] = useState(true)
  const { courses, allKnown, extensions, samplesEnabled } = useSiteCourses({
    samples: samplesOverride,
  })
  // The Clerk account, or the demo's made-up learner (account/accountState.ts).
  const { account, mode: accountMode } = useAccountState()
  const isDemo = accountMode === 'demo'
  const auth = useAuthActions()
  const cloudSync = useCloudSync()
  const [confirmClearCourseId, setConfirmClearCourseId] = useState<string | null>(null)
  const [confirmDeleteAccountOpen, setConfirmDeleteAccountOpen] = useState(false)
  const [deletingAccountData, setDeletingAccountData] = useState(false)
  const [progressRev, setProgressRev] = useState(0)
  const [semaHovered, setSemaHovered] = useState(false)

  // Bidirectional highlight state between Planets and ProgressDonut
  const [hoveredPlanetCategory, setHoveredPlanetCategory] = useState<string | null>(null)
  const [focusedPlanetCategory, setFocusedPlanetCategory] = useState<string | null>(null)
  const [pinnedPlanetCategory, setPinnedPlanetCategory] = useState<string | null>(null)
  const [activeDonutSliceId, setActiveDonutSliceId] = useState<string | null>(null)

  const todayKey = useMemo(() => toLocalDayKey(), [])

  // Every number on Profile is built from these records: one per finished
  // lesson of an enabled course, dated from the activity log (see
  // finishedLessonRecords), so the progress donut, the summary, the timeline
  // and the charts always count the same lessons.
  const activityRecords = useMemo(() => {
    void progressRev
    const local = readLocalLessonActivityRecords()
    const log =
      samplesEnabled && local.length === 0
        ? getDefaultSampleActivityRecords({ samples: true, todayKey })
        : local
    return finishedLessonRecords({ courses, records: log, todayKey })
  }, [courses, samplesEnabled, todayKey, progressRev])

  const stats = useMemo(
    () =>
      computeLearningStats({
        courses: siteCoursesToStatInputs(courses),
        activityRecords,
        todayKey,
      }),
    [courses, activityRecords, todayKey],
  )

  const streaks = useMemo(
    () => computeStreakStats(activityRecords, todayKey),
    [activityRecords, todayKey],
  )

  // Lessons finished in the last seven days, today included (the same seven
  // days as Home's days in a row tile).
  const lessonsThisWeek = useMemo(
    () => lastSevenDayCounts(activityRecords, todayKey).reduce((sum, n) => sum + n, 0),
    [activityRecords, todayKey],
  )

  const timelineCourses = useMemo(
    () =>
      courses.map(course => ({
        id: course.id,
        name: course.name,
        hue: course.cover.hue,
      })),
    [courses],
  )

  // Studied categories for Orbit Planets (one per category with at least 1 finished lesson)
  const studiedCategories = useMemo<StudiedCategoryPlanet[]>(() => {
    const byCat = new Map<string, { name: string; lessons: number }>()
    for (const course of courses) {
      if (course.enabled === false) continue
      const done = finishedLessonCount(course)
      if (done <= 0) continue
      const resolved = resolveCategory(course.subject?.trim() || 'General')
      const existing = byCat.get(resolved.id)
      if (existing) {
        existing.lessons += done
      } else {
        byCat.set(resolved.id, { name: resolved.name, lessons: done })
      }
    }
    return Array.from(byCat, ([categoryId, { name, lessons }]) => ({ categoryId, name, lessons }))
  }, [courses])

  // What each planet's card shows: the subject, its lessons, and the course
  // to carry on with (the last opened, else the furthest along that is not
  // finished, else the furthest along).
  const planetCards = useMemo(() => {
    const groups = new Map<string, { name: string; lessons: number; courses: typeof courses }>()
    for (const course of courses) {
      if (course.enabled === false) continue
      const done = finishedLessonCount(course)
      if (done <= 0) continue
      const resolved = resolveCategory(course.subject?.trim() || 'General')
      const g = groups.get(resolved.id) ?? { name: resolved.name, lessons: 0, courses: [] }
      g.lessons += done
      g.courses.push(course)
      groups.set(resolved.id, g)
    }
    const cards = new Map<string, PlanetCardData>()
    for (const [categoryId, g] of groups) {
      const ranked = [...g.courses].sort((a, b) => {
        const la = a.progress?.lastOpenedAt ?? 0
        const lb = b.progress?.lastOpenedAt ?? 0
        if (la !== lb) return lb - la
        const fa = finishedLessonCount(a) >= a.lessons.length ? 1 : 0
        const fb = finishedLessonCount(b) >= b.lessons.length ? 1 : 0
        if (fa !== fb) return fa - fb
        return finishedLessonCount(b) - finishedLessonCount(a) || a.name.localeCompare(b.name)
      })
      const top = ranked[0]
      cards.set(categoryId, {
        categoryId,
        name: g.name,
        lessons: g.lessons,
        courseCount: g.courses.length,
        lead: top
          ? {
              id: top.id,
              name: top.name,
              done: finishedLessonCount(top),
              total: top.lessons.length,
              cover: siteCourseToLibraryCourse(top),
              path: `/course/${encodeURIComponent(top.id)}`,
            }
          : null,
      })
    }
    return cards
  }, [courses])

  const handlePlanetOpen = useCallback(
    (data: PlanetCardData) => {
      setPinnedPlanetCategory(null)
      setHoveredPlanetCategory(null)
      if (data.lead) {
        logInfo('course', 'course.opened', `Opened course "${data.lead.name}" from Profile.`, {
          courseId: data.lead.id,
          courseName: data.lead.name,
          source: 'profile-planet',
        })
        onNavigate(data.lead.path)
      } else {
        onNavigate('/library')
      }
    },
    [onNavigate],
  )

  // Bidirectional mapping between Planet categoryId and ProgressDonut sliceId
  const courseCategoryById = useMemo(() => {
    const map = new Map<string, string>()
    for (const course of courses) {
      map.set(course.id, resolveCategory(course.subject?.trim() || 'General').id)
    }
    return map
  }, [courses])

  const donutActiveCategoryIds = useMemo(() => {
    if (!activeDonutSliceId) return null
    if (stats.donut.mode === 'subject') {
      const key = normalizeCategoryKey(activeDonutSliceId)
      if (key === 'other') {
        const namedCategories = new Set(stats.donut.slices
          .filter(slice => slice.id !== activeDonutSliceId)
          .map(slice => normalizeCategoryKey(slice.id)))
        return new Set(studiedCategories
          .map(category => category.categoryId)
          .filter(categoryId => !namedCategories.has(categoryId)))
      }
      return new Set([key])
    }
    const categoryId = courseCategoryById.get(activeDonutSliceId)
    return categoryId ? new Set([categoryId]) : null
  }, [activeDonutSliceId, stats.donut, studiedCategories, courseCategoryById])

  const planetSelectedCategory =
    hoveredPlanetCategory ?? focusedPlanetCategory ?? pinnedPlanetCategory

  const highlightedCategoryIds =
    donutActiveCategoryIds ?? (planetSelectedCategory ? new Set([planetSelectedCategory]) : null)

  const highlightedDonutSliceId = useMemo(() => {
    if (!planetSelectedCategory) return null
    if (stats.donut.mode === 'subject') {
      const exact = stats.donut.slices.find(
        s => normalizeCategoryKey(s.id) === planetSelectedCategory,
      )
      if (exact) return exact.id
      const other = stats.donut.slices.find(s => s.id === 'subject:other')
      return other ? other.id : null
    }
    const matchingSlice = stats.donut.slices.find(
      s => courseCategoryById.get(s.id) === planetSelectedCategory,
    )
    return matchingSlice ? matchingSlice.id : null
  }, [planetSelectedCategory, stats.donut.mode, stats.donut.slices, courseCategoryById])

  // A highlighted planet slows the orbit down; it never stops it (owner, 2026-12-08).
  const isOrbitSlowed = highlightedCategoryIds !== null

  const handlePlanetToggle = useCallback((categoryId: string) => {
    setPinnedPlanetCategory(prev => (prev === categoryId ? null : categoryId))
  }, [])

  // Dismiss a pinned planet highlight on Escape, or on a press anywhere that
  // is not a planet.
  useEffect(() => {
    if (!pinnedPlanetCategory) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinnedPlanetCategory(null)
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('.sx-orbit-planet-btn, .sx-orbit-card-pos')) return
      setPinnedPlanetCategory(null)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [pinnedPlanetCategory])

  const toolRecords = useMemo(
    () => extensions.filter(ext => ext.kind === 'tool'),
    [extensions],
  )

  const disabledCourseRecords = useMemo(
    () => extensions.filter(ext => ext.kind === 'course' && !ext.enabled),
    [extensions],
  )

  const installedItems = useMemo(() => {
    const courseIdsInList = new Set<string>()
    const orderedCourses = [...courses].sort(
      (a, b) => Number(b.enabled !== false) - Number(a.enabled !== false),
    )
    const courseItems = orderedCourses.slice(0, 6).map(course => {
      courseIdsInList.add(course.id)
      const isEnabled = course.enabled !== false
      return {
        kind: 'course' as const,
        id: course.id,
        name: course.name,
        meta: isEnabled
          ? `${finishedLessonCount(course)} of ${course.lessons.length} ${
              course.lessons.length === 1 ? 'lesson' : 'lessons'
            }`
          : 'Off',
        cover: siteCourseToLibraryCourse(course),
        path: isEnabled ? `/course/${encodeURIComponent(course.id)}` : '/settings/extensions',
        enabled: isEnabled,
      }
    })
    const remainingAfterCourses = Math.max(0, 6 - courseItems.length)
    const extraOffCourses = disabledCourseRecords
      .filter(ext => !courseIdsInList.has(ext.id))
      .slice(0, remainingAfterCourses)
      .map(ext => {
        const known = allKnown.find(c => c.id === ext.id)
        return {
          kind: 'course' as const,
          id: ext.id,
          name: ext.name,
          meta: 'Off',
          cover: known ? siteCourseToLibraryCourse(known) : null,
          path: '/settings/extensions',
          enabled: false,
        }
      })
    const remainingAfterOff = Math.max(0, 6 - courseItems.length - extraOffCourses.length)
    const toolItems = toolRecords.slice(0, remainingAfterOff).map(tool => ({
      kind: 'tool' as const,
      id: tool.id,
      name: tool.name,
      meta: tool.enabled ? 'Tool' : 'Off',
      cover: null,
      path: '/settings/extensions',
      enabled: tool.enabled,
    }))
    return [...courseItems, ...extraOffCourses, ...toolItems]
  }, [allKnown, courses, disabledCourseRecords, toolRecords])

  const savedProgressRows = useMemo(() => {
    void progressRev
    const map = readAllCourseProgress()
    const courseById = new Map(allKnown.map(c => [c.id, c]))
    return Object.entries(map)
      .filter(([, entry]) => entry.completedLessonIds.length > 0 || entry.lastOpenedAt !== null)
      .map(([courseId, entry]) => {
        const course = courseById.get(courseId)
        const total = course?.lessons.length ?? 0
        const done = course
          ? finishedLessonCount({ lessons: course.lessons, progress: entry })
          : entry.completedLessonIds.length
        const progressText =
          total > 0
            ? `${done} of ${total} ${total === 1 ? 'lesson' : 'lessons'} finished`
            : done > 0
              ? `${done} ${done === 1 ? 'lesson' : 'lessons'} finished`
              : 'Opened on this device'
        return {
          courseId,
          name: course?.name ?? courseId,
          progressText,
        }
      })
  }, [allKnown, progressRev])

  const totalInstalledCount = useMemo(() => {
    const ids = new Set(courses.map(c => c.id))
    for (const ext of disabledCourseRecords) ids.add(ext.id)
    return ids.size + toolRecords.length
  }, [courses, disabledCourseRecords, toolRecords])

  const storageBytes = useMemo(() => {
    void progressRev
    return measureLocalStorageBytes()
  }, [progressRev])

  // An account without a name shows its progress as the title, in the map's
  // one way to say it ("4 of 16 lessons"; map 7: never "Guest learner").
  const progressTitle =
    stats.totalLessons > 0
      ? `${stats.lessonsFinished} of ${stats.totalLessons} ${
          stats.totalLessons === 1 ? 'lesson' : 'lessons'
        }`
      : 'Profile'
  const displayName = account?.displayName ?? progressTitle

  // The status capsule and the line under the name (ProfileIdentity).
  const identityStatus = useMemo((): { label: string; tone: 'ok' | 'note' | 'plain' } => {
    if (isDemo) return { label: 'Demo Account', tone: 'note' }
    if (!account) return { label: 'On This Device', tone: 'plain' }
    if (cloudSync.status === 'syncing') return { label: 'Syncing', tone: 'ok' }
    if (cloudSync.status === 'error') return { label: 'Sync Paused', tone: 'note' }
    return { label: 'Synced', tone: 'ok' }
  }, [account, isDemo, cloudSync.status])

  const identityLine = useMemo(() => {
    if (isDemo) return 'Nothing you do here is kept.'
    if (!account) return 'Saved on this device. Sign in to keep it on every device.'
    if (cloudSync.status === 'error') {
      return account.email ? `${account.email}. Saved on this device until sync is back.` : 'Saved on this device until sync is back.'
    }
    return account.email ?? 'Your progress follows you to every device.'
  }, [account, isDemo, cloudSync.status])

  const identityStats = [
    { key: 'lessons', value: stats.lessonsFinished, label: stats.lessonsFinished === 1 ? 'Lesson' : 'Lessons' },
    { key: 'courses', value: stats.coursesInProgress, label: 'In Progress' },
    {
      key: 'streak',
      value: streaks.currentStreak,
      label: streaks.currentStreak === 1 ? 'Day in a Row' : 'Days in a Row',
    },
  ]

  const handleConfirmDeleteAccountData = async () => {
    setDeletingAccountData(true)
    try {
      await auth.deleteAccountData()
      setConfirmDeleteAccountOpen(false)
      setProgressRev(r => r + 1)
      onNotice?.(account ? 'Account and device data deleted' : 'Saved data deleted')
    } catch {
      onNotice?.('Could not clear cloud data right now. Try again when online.')
    } finally {
      setDeletingAccountData(false)
    }
  }

  const donutSubtitle =
    stats.donut.total > 0
      ? stats.donut.mode === 'subject'
        ? 'Lessons finished by subject'
        : 'Lessons finished by course'
      : 'Lessons Finished'

  const courseMetrics = [
    { key: 'lessonsFinished', value: stats.lessonsFinished, label: 'Lessons Finished' },
    { key: 'totalLessons', value: stats.totalLessons, label: 'Total Lessons' },
    { key: 'coursesInLibrary', value: stats.coursesInLibrary, label: 'Courses' },
    { key: 'coursesInProgress', value: stats.coursesInProgress, label: 'In Progress' },
  ] as const
  // The avatar keeps its size (UI-FINAL section 5: 144px desk, 120px phone).
  const avatarSize = isPhone ? AVATAR_PX.phone : AVATAR_PX.desk

  // Sema follows the cursor while it moves and looks around the room while it
  // rests (owner, 2026-12-08: "more like looking around").
  const pointerIdle = usePointerIdle()
  const semaGlancing = pointerIdle && !semaHovered && heroVisible
  const semaGlance = useGlance(!semaGlancing)

  const avatarNode = (
    <div
      className="sx-profile-avatar-shell"
      data-testid="profile-avatar-shell"
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') setSemaHovered(true)
      }}
      onPointerLeave={event => {
        if (event.pointerType === 'mouse') setSemaHovered(false)
      }}
    >
      {account?.avatarUrl ? (
        <img
          src={account.avatarUrl}
          alt={displayName}
          className="sx-profile-avatar-img"
          data-testid="profile-avatar-image"
        />
      ) : (
        <div
          className="sx-profile-avatar-sema"
          data-testid="profile-sema-avatar"
          title="Drag or stretch Sema"
        >
          <Sema
            variant="face"
            state="idle"
            shape={prefs.semaShape}
            tail={prefs.semaTail}
            expression={semaHovered ? 'happy' : prefs.semaExpression}
            size={avatarSize - 8}
            interactive={true}
            followCursor={true}
            lookAt={semaGlancing ? semaGlance : null}
            ariaLabel="Your Sema companion"
          />
        </div>
      )}
    </div>
  )

  // The hero: one huge orbit, the name and the account's actions under it.
  // The first screen keeps room for the bar (about 96px), the name block
  // (about 120px) and a little of what follows.
  const heroSection = (
    <ProfileHero
      avatar={avatarNode}
      avatarSize={avatarSize}
      categories={studiedCategories}
      isPhone={isPhone}
      viewportHeight={viewportHeight}
      heightReserve={isPhone ? 300 : 290}
      highlightedCategoryIds={highlightedCategoryIds}
      pinnedCategoryId={pinnedPlanetCategory}
      activeTooltipCategoryId={hoveredPlanetCategory ?? focusedPlanetCategory ?? pinnedPlanetCategory}
      slowed={isOrbitSlowed}
      onPlanetHover={setHoveredPlanetCategory}
      onPlanetFocus={setFocusedPlanetCategory}
      onPlanetToggle={handlePlanetToggle}
      planetCards={planetCards}
      onPlanetOpen={handlePlanetOpen}
      onVisibleChange={setHeroVisible}
    >
      <div className="sx-profile-hero-identity">
        <ProfileIdentity
          status={identityStatus.label}
          tone={identityStatus.tone}
          name={displayName}
          line={identityLine}
          stats={identityStats}
          action={
            isDemo ? (
              <button
                type="button"
                className="sx-profile-id-cta"
                data-testid="profile-leave-demo"
                onClick={() => {
                  leaveDemo('menu')
                  onNotice?.('Left the demo. Your own progress is back.')
                }}
              >
                <LogOut size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Leave the Demo</span>
              </button>
            ) : auth.isClerkActive ? (
              <button
                type="button"
                className="sx-profile-id-cta"
                data-testid="profile-manage-account"
                onClick={() => auth.openAccount()}
              >
                <UserCog size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Manage Account</span>
              </button>
            ) : (
              <button
                type="button"
                className="sx-profile-id-cta"
                data-testid="profile-sign-out"
                onClick={() => {
                  void auth.signOut()
                  onNotice?.('Signed out. Your progress stays on this device.')
                }}
              >
                <LogOut size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            )
          }
          quietActions={
            account && !isDemo && auth.isClerkActive ? (
              <>
                <Button
                  variant="quiet"
                  size="compact"
                  data-testid="profile-sync-now"
                  disabled={cloudSync.status === 'syncing'}
                  onClick={() => void auth.syncNow()}
                >
                  <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                  <span>{cloudSync.status === 'syncing' ? 'Syncing' : 'Sync Now'}</span>
                </Button>
                <Button
                  variant="quiet"
                  size="compact"
                  data-testid="profile-sign-out"
                  onClick={() => {
                    void auth.signOut()
                    onNotice?.('Signed out. Your progress stays on this device.')
                  }}
                >
                  <LogOut size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Sign Out</span>
                </Button>
              </>
            ) : undefined
          }
        />
      </div>
    </ProfileHero>
  )

  // The data cards. On a wide desk they fill the right-hand column; stacked,
  // they follow the hero. Each card says one thing: what is finished, how
  // steady the rhythm is, and where the finishes went.
  const progressIsland = (
    <Island
      as="section"
      className="sx-profile-progress-island"
      aria-labelledby="profile-progress-heading"
      data-testid="profile-stats-island"
    >
      <IslandHeader
        title="Your Progress"
        titleId="profile-progress-heading"
        subtitle={donutSubtitle}
      />
      <div className="sx-profile-progress-body">
        <div className="sx-profile-donut-col">
          <ProgressDonut
            donut={stats.donut}
            highlightedSliceId={highlightedDonutSliceId}
            onActiveSliceChange={setActiveDonutSliceId}
          />
        </div>
        <dl
          className="sx-profile-metrics-grid"
          aria-label="Learning Statistics"
          data-testid="profile-summary-stats"
          data-count={courseMetrics.length}
        >
          {courseMetrics.map(item => (
            <div key={item.key} className="sx-profile-metric-cell">
              <dd className="sx-profile-metric-value" data-testid={`stat-value-${item.key}`}>
                {item.value}
              </dd>
              <dt className="sx-profile-metric-label">{item.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </Island>
  )

  const rhythmIsland = (
    <Island
      as="section"
      className="sx-profile-rhythm-island"
      aria-labelledby="sx-activity-rhythm-title"
      data-testid="profile-rhythm-island"
    >
      <ActivityRhythmPart currentStreak={streaks.currentStreak} lessonsThisWeek={lessonsThisWeek} />
    </Island>
  )

  const byCourseIsland = (
    <Island
      as="section"
      className="sx-profile-by-course-island"
      aria-labelledby="sx-activity-by-course-title"
      data-testid="profile-summary-island"
    >
      <ActivityByCoursePart />
    </Island>
  )

  const activityIsland = (
    <Island
      as="section"
      className="sx-profile-activity-island"
      aria-labelledby="sx-activity-daily-title"
      data-testid="profile-activity-island"
    >
      <ActivityDailyPart />
    </Island>
  )

  const lessonsOverTimeIsland = (
    <Island
      as="section"
      className="sx-profile-activity-island"
      aria-labelledby="sx-activity-trend-title"
      data-testid="profile-lessons-over-time-island"
    >
      <ActivityLessonsOverTimePart />
    </Island>
  )

  const sessionsIsland = (
    <Island
      as="section"
      className="sx-profile-activity-island"
      aria-labelledby="sx-activity-sessions-title"
      data-testid="profile-sessions-island"
    >
      <ActivitySessionsPart />
    </Island>
  )

  const installedIsland = (
    <Island
      className="sx-profile-section"
      aria-labelledby="profile-installed-heading"
      data-testid="profile-installed-section"
    >
      <IslandHeader
        title="Your Courses and Tools"
        titleId="profile-installed-heading"
        count={
          <CountMark
            value={totalInstalledCount}
            label={`${totalInstalledCount} ${totalInstalledCount === 1 ? 'item' : 'items'}`}
          />
        }
        action={
          <a
            href="#/settings/extensions"
            className="sx-profile-head-link sx-pressable"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/settings/extensions')
            }}
          >
            Manage or Remove
          </a>
        }
      />

      {installedItems.length > 0 ? (
        <Lane
          ariaLabel="Your Courses and Tools"
          size="compact"
          testId="profile-installed-lane"
        >
          {installedItems.map(item => {
            const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              if (item.kind === 'course' && item.enabled) {
                logInfo('course', 'course.opened', `Opened course "${item.name}" from Profile.`, {
                  courseId: item.id,
                  courseName: item.name,
                  source: 'profile',
                })
              }
              onNavigate(item.path)
            }

            return (
              <div
                key={`${item.kind}:${item.id}`}
                className={`sx-profile-lane-item${item.enabled ? '' : ' is-off'}`}
                data-enabled={item.enabled ? 'true' : 'false'}
              >
                {item.kind === 'course' && item.cover ? (
                  <CourseCard
                    course={item.cover}
                    href={`#${item.path}`}
                    meta={item.meta}
                    showBadgeSlot={false}
                    showProgressLine={false}
                    onClick={handleOpen}
                  />
                ) : (
                  <a
                    href={`#${item.path}`}
                    className="sx-card sx-profile-tool-card"
                    onClick={handleOpen}
                  >
                    <div className="sx-profile-tool-cover" aria-hidden="true">
                      <Wrench size={20} strokeWidth={1.8} />
                    </div>
                    <div className="sx-card-caption">
                      <span className="sx-card-title">{item.name}</span>
                      <span className="sx-card-meta">{item.meta}</span>
                    </div>
                  </a>
                )}
              </div>
            )
          })}
        </Lane>
      ) : (
        <StateBlock
          compact={true}
          art="empty"
          title="No courses or tools added yet."
          primaryAction={{
            label: 'Add a Course',
            variant: 'outline',
            onClick: () => onNavigate('/add'),
          }}
          testId="profile-installed-empty"
        />
      )}
    </Island>
  )

  const accountIsland = (
    <Island
      className="sx-profile-section"
      aria-labelledby="profile-storage-heading"
      data-testid="profile-storage-section"
    >
      <IslandHeader title="Account and This Device" titleId="profile-storage-heading" />

      {/* Section A: Storage and Backup */}
      <div className="sx-profile-rows">
        <div className="sx-profile-row">
          <div className="sx-profile-row-copy">
            <p className="sx-profile-row-title">
              <HardDrive size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Saved on This Device</span>
            </p>
            <span className="sx-profile-row-meta">
              Progress, preferences, and added courses stay in this browser.
            </span>
            {storageBytes !== null && storageBytes > 0 && (
              <div className="sx-profile-meter" data-testid="profile-storage-meter">
                <span className="sx-profile-meter-track" aria-hidden="true">
                  <span
                    className="sx-profile-meter-fill"
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0.01, storageBytes / STORAGE_BUDGET_BYTES))})`,
                    }}
                  />
                </span>
                <span className="sx-profile-meter-label">
                  {formatBytes(storageBytes)} of about {formatBytes(STORAGE_BUDGET_BYTES)}
                </span>
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="compact"
            data-testid="profile-download-backup"
            onClick={() => {
              if (downloadSyntaxBackup()) {
                onNotice?.('Backup downloaded')
              }
            }}
          >
            <Download size={15} strokeWidth={2} aria-hidden="true" />
            <span>Download Backup</span>
          </Button>
        </div>

        {savedProgressRows.map(row => {
          const isConfirming = confirmClearCourseId === row.courseId
          return (
            <div
              key={row.courseId}
              className="sx-profile-row"
              data-testid={`profile-saved-course-${row.courseId}`}
            >
              <div className="sx-profile-row-copy">
                <p className="sx-profile-row-title">{row.name}</p>
                <span className="sx-profile-row-meta">{row.progressText}</span>
              </div>

              {isConfirming ? (
                <div className="sx-profile-row-actions">
                  <Button
                    variant="danger-outline"
                    size="compact"
                    data-testid={`profile-confirm-clear-${row.courseId}`}
                    onClick={() => {
                      deleteCourseProgress(row.courseId)
                      setConfirmClearCourseId(null)
                      setProgressRev(r => r + 1)
                      logInfo(
                        'course',
                        'course.progress_cleared',
                        `Cleared local progress for "${row.name}".`,
                        { courseId: row.courseId, courseName: row.name, source: 'profile' },
                      )
                      onNotice?.(`Cleared saved progress for ${row.name}`)
                    }}
                  >
                    <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Confirm Clear</span>
                  </Button>
                  <Button
                    variant="quiet"
                    size="compact"
                    onClick={() => setConfirmClearCourseId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="quiet"
                  size="compact"
                  aria-label={`Clear saved progress for ${row.name}`}
                  data-testid={`profile-clear-${row.courseId}`}
                  onClick={() => setConfirmClearCourseId(row.courseId)}
                >
                  <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Clear Progress</span>
                </Button>
              )}
            </div>
          )
        })}
      </div>

      <hr className="sx-profile-divider" />

      <div className="sx-profile-account-actions">
        <div className="sx-profile-action-row">
          <div className="sx-profile-row-copy">
            <p className="sx-profile-row-title">Remove Courses or Tools</p>
            <span className="sx-profile-row-meta">
              Remove a course or tool without losing your progress.
            </span>
          </div>
          <Button
            variant="outline"
            size="compact"
            data-testid="profile-open-extensions"
            onClick={() => onNavigate('/settings/extensions')}
          >
            <span>Open Extensions</span>
          </Button>
        </div>

        <div className="sx-profile-action-row sx-profile-danger-row" data-testid="profile-danger-zone">
          <div className="sx-profile-row-copy">
            <p className="sx-profile-row-title is-danger">Delete Account Data</p>
            <span className="sx-profile-row-meta">
              {account
                ? 'Permanently clears saved courses, progress, activity, and settings from your account and this device.'
                : 'Permanently clears saved courses, progress, activity, and settings.'}
            </span>
          </div>
          <Button
            variant="danger-outline"
            size="compact"
            data-testid="profile-delete-account-data"
            disabled={deletingAccountData}
            onClick={() => setConfirmDeleteAccountOpen(true)}
          >
            <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>Delete Account Data</span>
          </Button>
        </div>
      </div>
    </Island>
  )

  const chartPair = (
    <div className="sx-profile-chart-pair" data-testid="profile-chart-pair">
      {lessonsOverTimeIsland}
      {sessionsIsland}
    </div>
  )

  return (
    <section
      className="sx-profile-page"
      aria-label="Profile"
      data-testid="page-profile"
      data-layout={isDesktopTwoCol ? 'columns' : 'stack'}
    >
      <ActivityProvider
        courses={timelineCourses}
        todayKey={todayKey}
        fixtureRecords={activityRecords}
      >
        {isDesktopTwoCol ? (
          // The layout of #132 (owner, 2026-12-09 13:10: "the data all on the
          // right-hand side"), in the original Profile's order of importance
          // (owner, 19:30: "the wrong things on the side compared to the
          // original"): the person, then their courses, then their activity
          // in the main column; the numbers and the account's housekeeping,
          // secondary, in the side column.
          <div className="sx-profile-columns" data-testid="profile-columns">
            <div className="sx-profile-main-col">
              {heroSection}
              {installedIsland}
              {activityIsland}
              {chartPair}
            </div>
            <aside className="sx-profile-side-col" aria-label="Your Numbers" data-testid="profile-side-col">
              {progressIsland}
              {rhythmIsland}
              {byCourseIsland}
              {accountIsland}
            </aside>
          </div>
        ) : (
          // One column: the original's order. The person, their progress,
          // their courses, then the detail, then the account.
          <>
            {heroSection}
            {progressIsland}
            {rhythmIsland}
            {installedIsland}
            {activityIsland}
            {chartPair}
            {byCourseIsland}
            {accountIsland}
          </>
        )}
      </ActivityProvider>

      <ConfirmDialog
        open={confirmDeleteAccountOpen}
        title="Delete account data?"
        body={
          account
            ? 'This clears your saved courses, progress, activity, and settings from your account and this device. This cannot be undone.'
            : 'This clears your saved courses, progress, activity, and settings from this device. This cannot be undone.'
        }
        confirmLabel={deletingAccountData ? 'Deleting...' : 'Delete Account Data'}
        onConfirm={() => void handleConfirmDeleteAccountData()}
        onCancel={() => {
          if (!deletingAccountData) setConfirmDeleteAccountOpen(false)
        }}
        testId="delete-account-data-dialog"
      />
    </section>
  )
}
