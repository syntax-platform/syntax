import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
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
import { usePageVisible } from '../frame/pageVisibility'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { downloadSyntaxBackup } from '../search/searchData'
import { Sema } from '../sema/Sema'
import { useGlance, usePointerIdle } from '../sema/useGlance'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { Button } from '../ui/action'
import {
  ActivityDailyPart,
  ActivityLessonsOverTimePart,
  ActivityProvider,
  ActivitySessionsPart,
  ActivitySummaryPart,
} from '../ui/activity/ActivityTimeline'
import { CourseCard } from '../ui/card'
import { CountMark } from '../ui/countMark'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader, NotchedIsland } from '../ui/island'
import { Lane } from '../ui/lane'
import { normalizeCategoryKey, resolveCategory } from '../ui/planet'
import { StateBlock } from '../ui/state'
import {
  PLANET_PX,
  ProfileOrbitStage,
  formatBytes,
  measureLocalStorageBytes,
  type StudiedCategoryPlanet,
} from './ProfileOrbit'
import {
  holeHalfWidth,
  ringRatioForAvatar,
  orbitLayout,
  profileRingsSize,
} from './orbitGeometry'
import { useHoleIndent } from './useHoleIndent'
import { leaveDemo, useAccountMode, useAccountState } from '../account/accountState'
import { ProfileSignedOut } from './ProfileSignedOut'
import './profile.css'

/** Browsers give a site about 5 MB of localStorage. */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024
const PHONE_MEDIA_QUERY = '(max-width: 767px)'
const DESKTOP_TWO_COL_QUERY = '(min-width: 1024px)'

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

/** The window's height, kept current on resize (0 where there is no window). */
function useViewportHeight(): number {
  const [height, setHeight] = useState<number>(() =>
    typeof window === 'undefined' ? 0 : window.innerHeight,
  )
  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => setHeight(prev => (prev === window.innerHeight ? prev : window.innerHeight))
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
  const pageVisible = usePageVisible()
  const heroStageRef = useRef<HTMLDivElement | null>(null)
  const [heroInView, setHeroInView] = useState(true)
  const [heroWidth, setHeroWidth] = useState(0)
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

  // Pause orbits and planets whenever the hero scrolls off screen.
  useEffect(() => {
    const el = heroStageRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) {
          setHeroInView(entry.isIntersecting)
        }
      },
      // The orbit reaches well past the thin seam it is centred in.
      { rootMargin: '320px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Track the hero's width so the rings can shrink to keep their notch on
  // narrow phones (the notch falls back to a plain outline when it cannot fit).
  useEffect(() => {
    const el = heroStageRef.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      setHeroWidth(prev => (prev === w ? prev : w))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // A highlighted planet slows the orbit down; it never stops it (owner, 2026-12-08).
  const isOrbitPaused = !heroInView || !pageVisible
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
      if (target instanceof Element && target.closest('.sx-orbit-planet-btn')) return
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

  // Signed out, the hero leads with the person's progress, in the map's one
  // way to say it ("4 of 16 lessons"); Sign in is a quiet control beside it
  // (rule 3: never a sign-in prompt first; map 7: never "Guest learner").
  // With no course yet there is no progress to show, so the title is the
  // place's own name.
  const progressTitle =
    stats.totalLessons > 0
      ? `${stats.lessonsFinished} of ${stats.totalLessons} ${
          stats.totalLessons === 1 ? 'lesson' : 'lessons'
        }`
      : 'Profile'
  const displayName = account?.displayName ?? progressTitle

  const syncSubtitle = useMemo(() => {
    if (!account) {
      return 'Saved on this device. Sign in to keep it on every device.'
    }
    if (isDemo) {
      return 'Demo account. Nothing you do here is kept.'
    }
    if (cloudSync.status === 'syncing') {
      return account.email ? `${account.email} · Syncing to your account...` : 'Syncing to your account...'
    }
    if (cloudSync.status === 'error') {
      return account.email
        ? `${account.email} · Saved on this device (sync paused)`
        : 'Saved on this device (sync paused)'
    }
    return account.email
      ? `${account.email} · Synced to your account`
      : 'Synced to your account'
  }, [account, isDemo, cloudSync.status])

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
  // The rhythm numbers live in the top tab on every layout (owner,
  // 2026-12-08 night: the top tab carries data, Sign in moved to the centre
  // of the top bar). On a split desk they sit beside the orbit, balancing
  // the progress line on the left; stacked, they sit under the line.
  const rhythmMetrics = [
    {
      key: 'currentStreak',
      value: streaks.currentStreak,
      label: streaks.currentStreak === 1 ? 'Day in a row' : 'Days in a Row',
      testId: 'profile-streak-value',
    },
    {
      key: 'daysActive',
      value: stats.daysActive,
      label: 'Days Active',
      testId: 'profile-days-active',
    },
    {
      key: 'lessonsThisWeek',
      value: lessonsThisWeek,
      label: lessonsThisWeek === 1 ? 'Lesson this week' : 'Lessons This Week',
      testId: 'profile-lessons-this-week',
    },
  ] as const
  const heroMetrics = courseMetrics

  // The avatar keeps its size (UI-FINAL section 5: 144px desk, 120px phone).
  // On a phone the rings cannot grow past the tab, so the inner rings move
  // out around the avatar instead (ringRatioForAvatar).
  const avatarSize = isPhone ? 120 : 144
  // The orbit is the hero (owner, 2026-12-08). Its rings tumble in every
  // direction, so it needs a round space: the tab above (name and Sign in)
  // cuts a half circle up from its bottom edge, the tabs below cut the other
  // half down from their top edge, and the orbit sits in the hole, centred
  // in the gap between them. The hole leaves room for half of the largest
  // planet riding the outer ring.
  const planetMax = isPhone ? PLANET_PX.phone.max : PLANET_PX.desk.max
  const ringsClearance = isPhone ? 8 : 12
  const seamHalf = isPhone ? 8 : 12
  const splitNotchOffset = 12
  const tabPad = isPhone ? 18 : 24
  const ringsSize = profileRingsSize({
    heroWidth,
    isPhone,
    twoCol: isDesktopTwoCol,
    avatarSize,
    planetMax,
    clearance: ringsClearance,
    seamHalf,
    viewportHeight,
  })
  // Phone: the inner ring's far side just clears the avatar's edge, so the
  // three rings keep as much room between them as the tab allows.
  const ringRatio = useMemo(
    () => ringRatioForAvatar(ringsSize, avatarSize, isPhone ? 2 : 14),
    [ringsSize, avatarSize, isPhone],
  )
  const orbit = useMemo(
    () => orbitLayout({ ringsSize, planetMax, clearance: ringsClearance }),
    [ringsSize, planetMax, ringsClearance],
  )
  const holeRadius = orbit.notchRadius
  const notchSize = ringsSize
  const holeDepth = holeRadius - seamHalf

  // Top tab. Desk: name on the left and the account actions on the right,
  // beside the hole, with a strip of tab above it. Stacked: everything
  // centred above the hole.
  const heroStrip = 32
  const heroTabMin = holeDepth + heroStrip
  // Desk: the name and the actions sit centred in the band beside the hole's
  // upper half (not pinned to the top with an empty band below them).
  // The identity block (title, line, Sign in) is about 140px tall.
  const heroContentBottom = Math.round(heroTabMin / 2 + 72)
  const heroColMax = Math.max(
    160,
    Math.floor(
      (heroWidth > 0 ? heroWidth : 1100) / 2 -
        holeHalfWidth(holeRadius, heroTabMin + seamHalf - heroContentBottom) -
        tabPad -
        16,
    ),
  )
  const heroNotchRoom = holeDepth + 16

  // Split tabs below on desk: each block steps in beside the hole just
  // enough to clear it, so headers and rows sit beside the curve.
  useHoleIndent({
    tabTestId: 'profile-stats-island',
    selector: '.sx-island-header, .sx-donut-stage, .sx-donut-legend, .sx-profile-metrics-grid',
    side: 'right',
    radius: holeRadius,
    offX: splitNotchOffset,
    offY: seamHalf,
    padding: tabPad,
    clear: 16,
    enabled: isDesktopTwoCol,
  })
  useHoleIndent({
    tabTestId: 'profile-summary-island',
    selector: '.sx-island-header, .sx-activity-stat',
    side: 'left',
    radius: holeRadius,
    offX: splitNotchOffset,
    offY: seamHalf,
    padding: tabPad,
    clear: 16,
    enabled: isDesktopTwoCol,
    // J2 row 14: one left edge for the header and every block, clear of the cutout.
    uniform: true,
  })

  const heroStageStyle = {
    '--sx-rings-size': `${ringsSize}px`,
    '--sx-seam': `${seamHalf * 2}px`,
    '--sx-hero-tab-min': `${heroTabMin}px`,
    '--sx-hero-col-max': `${heroColMax}px`,
    '--sx-hero-notch-room': `${heroNotchRoom}px`,
  } as CSSProperties

  // Sema follows the cursor while it moves and looks around the room while it
  // rests (owner, 2026-12-08: "more like looking around").
  const pointerIdle = usePointerIdle()
  const semaGlancing = pointerIdle && !semaHovered && heroInView && pageVisible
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
            size={isPhone ? 114 : 136}
            interactive={true}
            followCursor={true}
            lookAt={semaGlancing ? semaGlance : null}
            ariaLabel="Your Sema companion"
          />
        </div>
      )}
    </div>
  )

  const heroSection = (
    <NotchedIsland
      as="header"
      className="sx-profile-hero-tab"
      notchEdge="bottom"
      notchAlign="center"
      notchSize={notchSize}
      notchGap={orbit.gap}
      notchOffsetY={seamHalf}
      data-testid="profile-hero"
      data-phone={isPhone ? 'true' : undefined}
      data-layout={isDesktopTwoCol ? 'split' : 'stack'}
      data-hero-visible={heroInView && pageVisible ? 'true' : 'false'}
    >
      <div className="sx-profile-hero-identity">
        <h1 data-testid="profile-display-name">{displayName}</h1>
        <p className="sx-profile-subtitle" data-testid="profile-sync-line">
          {syncSubtitle}
        </p>

        {/* Signed in, the account's own actions sit under the line. Signed
            out there is none here: Sign in lives in the centre of the top bar. */}
        {isDemo && (
          <div className="sx-profile-hero-actions" data-testid="profile-hero-actions">
            <Button
              variant="outline"
              size="compact"
              data-testid="profile-leave-demo"
              onClick={() => {
                leaveDemo('menu')
                onNotice?.('Left the demo. Your own progress is back.')
              }}
            >
              <LogOut size={15} strokeWidth={2} aria-hidden="true" />
              <span>Leave the Demo</span>
            </Button>
          </div>
        )}
        {account && !isDemo && (
          <div className="sx-profile-hero-actions" data-testid="profile-hero-actions">
            {auth.isClerkActive && (
              <Button
                variant="outline"
                size="compact"
                data-testid="profile-manage-account"
                onClick={() => auth.openAccount()}
              >
                <UserCog size={15} strokeWidth={2} aria-hidden="true" />
                <span>Manage Account</span>
              </Button>
            )}
            {auth.isClerkActive && (
              <Button
                variant="quiet"
                size="compact"
                data-testid="profile-sync-now"
                disabled={cloudSync.status === 'syncing'}
                onClick={() => void auth.syncNow()}
              >
                <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                <span>{cloudSync.status === 'syncing' ? 'Syncing' : 'Sync now'}</span>
              </Button>
            )}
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
          </div>
        )}
        {/* Under 360 px the top bar has no room for Sign in, so only there
            it shows here (CSS hides it on wider screens). */}
        {!account && auth.isClerkActive && (
          <Button
            variant="primary"
            size="compact"
            className="sx-profile-sign-in-narrow"
            data-testid="profile-sign-in-narrow"
            onClick={() => auth.openSignIn()}
          >
            <span>Sign In</span>
          </Button>
        )}
      </div>

      <dl className="sx-profile-hero-rhythm" aria-label="Study Rhythm" data-testid="profile-hero-rhythm">
        {rhythmMetrics.map(item => (
          <div key={item.key} className="sx-profile-metric-cell">
            <dd className="sx-profile-metric-value" data-testid={item.testId}>
              {item.value}
            </dd>
            <dt className="sx-profile-metric-label">{item.label}</dt>
          </div>
        ))}
      </dl>
    </NotchedIsland>
  )

  const orbitSeam = (
    <div
      ref={heroStageRef}
      className="sx-profile-orbit-seam"
      data-testid="profile-orbit-seam"
      data-notch-size={ringsSize}
    >
      <div className="sx-profile-hero-orbit-wrap">
        <ProfileOrbitStage
          ringsSize={ringsSize}
          stageSize={orbit.stageSize}
          avatarSize={avatarSize}
          ringRatio={ringRatio}
          avatar={avatarNode}
          categories={studiedCategories}
          isPhone={isPhone}
          highlightedCategoryIds={highlightedCategoryIds}
          pinnedCategoryId={pinnedPlanetCategory}
          activeTooltipCategoryId={hoveredPlanetCategory ?? focusedPlanetCategory ?? pinnedPlanetCategory}
          paused={isOrbitPaused}
          slowed={isOrbitSlowed}
          onPlanetHover={setHoveredPlanetCategory}
          onPlanetFocus={setFocusedPlanetCategory}
          onPlanetToggle={handlePlanetToggle}
        />
      </div>
    </div>
  )

  const progressBody = (
    <>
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
          aria-label="Learning statistics"
          data-testid="profile-summary-stats"
          data-count={heroMetrics.length}
        >
          {heroMetrics.map(item => (
            <div key={item.key} className="sx-profile-metric-cell">
              <dd
                className="sx-profile-metric-value"
                data-testid={'testId' in item ? item.testId : `stat-value-${item.key}`}
              >
                {item.value}
              </dd>
              <dt className="sx-profile-metric-label">{item.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </>
  )

  const summaryBody = (
    <>
      <IslandHeader
        title="Learning Summary"
        titleId="profile-summary-heading"
        subtitle="Progress, rhythm, and finishes by course"
      />
      <ActivitySummaryPart />
    </>
  )

  const topTabsSection = (
    <div
      className="sx-profile-top-tabs"
      data-testid="profile-top-tabs"
    >
      <NotchedIsland
        as="section"
        className="sx-profile-progress-island sx-profile-split-left"
        notchSize={notchSize}
        notchGap={orbit.gap}
        notchOffsetY={seamHalf}
        notchAlign={isDesktopTwoCol ? 'top-right' : 'center'}
        notchOffset={isDesktopTwoCol ? splitNotchOffset : 0}
        aria-labelledby="profile-progress-heading"
        data-testid="profile-stats-island"
      >
        {progressBody}
      </NotchedIsland>

      {isDesktopTwoCol ? (
        <NotchedIsland
          as="section"
          className="sx-profile-summary-island sx-profile-split-right"
          notchSize={notchSize}
          notchGap={orbit.gap}
          notchOffsetY={seamHalf}
          notchAlign="top-left"
          notchOffset={splitNotchOffset}
          aria-labelledby="profile-summary-heading"
          data-testid="profile-summary-island"
        >
          {summaryBody}
        </NotchedIsland>
      ) : (
        <Island
          as="section"
          className="sx-profile-summary-island"
          aria-labelledby="profile-summary-heading"
          data-testid="profile-summary-island"
        >
          {summaryBody}
        </Island>
      )}
    </div>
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

  return (
    <section
      className="sx-profile-page"
      aria-label="Profile"
      data-testid="page-profile"
      data-layout={isDesktopTwoCol ? 'split-top' : 'stack'}
    >
      <ActivityProvider
        courses={timelineCourses}
        todayKey={todayKey}
        fixtureRecords={activityRecords}
      >
        <div className="sx-profile-hero-and-top" style={heroStageStyle}>
          {heroSection}
          {orbitSeam}
          {topTabsSection}
        </div>
        {activityIsland}
        <div className="sx-profile-chart-pair" data-testid="profile-chart-pair">
          {lessonsOverTimeIsland}
          {sessionsIsland}
        </div>
        {installedIsland}
        {accountIsland}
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
