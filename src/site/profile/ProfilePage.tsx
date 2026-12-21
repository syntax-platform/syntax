import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Download,
  HardDrive,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  UserCog,
  Wrench,
} from 'lucide-react'
import { useAccount } from '../account'
import { useAuthActions } from '../clerkAuth'
import { useCloudSync } from '../clerkSync'
import { ProgressDonut } from '../components/ProgressDonut'
import {
  computeLearningStats,
  deleteCourseProgress,
  getDefaultSampleActivityRecords,
  readAllCourseProgress,
  readLocalLessonActivityRecords,
  siteCoursesToStatInputs,
  toLocalDayKey,
  useSiteCourses,
} from '../courses'
import { computeStreakStats } from '../courses/streak'
import { usePageVisible } from '../frame/pageVisibility'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { downloadSyntaxBackup } from '../search/searchData'
import { Sema } from '../sema/Sema'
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
import { Island, IslandHeader, NotchedIsland, maxNotchSizeForWidth } from '../ui/island'
import { Lane } from '../ui/lane'
import { normalizeCategoryKey, resolveCategory } from '../ui/planet'
import { StateBlock } from '../ui/state'
import {
  ProfileOrbitStage,
  formatBytes,
  measureLocalStorageBytes,
  type StudiedCategoryPlanet,
} from './ProfileOrbit'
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

export interface ProfilePageProps {
  prefs?: SitePrefs
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samplesOverride?: boolean
}

export function ProfilePage({
  prefs = DEFAULT_SITE_PREFS,
  onNavigate,
  onNotice,
  samplesOverride,
}: ProfilePageProps) {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY)
  const isDesktopTwoCol = useMediaQuery(DESKTOP_TWO_COL_QUERY)
  const pageVisible = usePageVisible()
  const heroStageRef = useRef<HTMLDivElement | null>(null)
  const [heroInView, setHeroInView] = useState(true)
  const [heroWidth, setHeroWidth] = useState(0)
  const { courses, allKnown, extensions, samplesEnabled } = useSiteCourses({
    samples: samplesOverride,
  })
  const account = useAccount()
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

  const { activityRecords, timelineFixtureRecords } = useMemo(() => {
    void progressRev
    const local = readLocalLessonActivityRecords()
    if (samplesEnabled && local.length === 0) {
      const sampleRecords = getDefaultSampleActivityRecords({ samples: true, todayKey })
      return { activityRecords: sampleRecords, timelineFixtureRecords: sampleRecords }
    }
    return { activityRecords: local, timelineFixtureRecords: undefined }
  }, [samplesEnabled, todayKey, progressRev])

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
      const done = course.progress.completedLessonIds.length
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
      { rootMargin: '48px' },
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

  const isOrbitPaused =
    highlightedCategoryIds !== null || !heroInView || !pageVisible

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
          ? `${course.progress.completedLessonIds.length} of ${course.lessons.length} ${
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
        const done = entry.completedLessonIds.length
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

  const displayName = account?.displayName ?? 'Guest learner'

  const syncSubtitle = useMemo(() => {
    if (!account) {
      return 'Saved on this device. Sign in to sync across devices.'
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
  }, [account, cloudSync.status])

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
      : 'Lessons finished'

  const heroMetrics = [
    { key: 'lessonsFinished', value: stats.lessonsFinished, label: 'Lessons finished' },
    { key: 'totalLessons', value: stats.totalLessons, label: 'Total lessons' },
    { key: 'coursesInLibrary', value: stats.coursesInLibrary, label: 'Courses' },
    { key: 'coursesInProgress', value: stats.coursesInProgress, label: 'In progress' },
    {
      key: 'currentStreak',
      value: streaks.currentStreak,
      label: 'Current streak',
      testId: 'profile-streak-value',
    },
    {
      key: 'daysActive',
      value: stats.daysActive,
      label: 'Days active',
      testId: 'profile-days-active',
    },
  ] as const

  const avatarSize = isDesktopTwoCol ? 144 : 86
  // On desktop we keep the full 360px centered circular cutout; on smaller
  // screens the orbit sits on the left (188px) so a compact Progress Donut
  // sits right beside it in the notched Thick tab's right wing.
  const ringsGap = isDesktopTwoCol ? 24 : 10
  const ringsMax = isDesktopTwoCol ? 360 : 188
  const ringsFit =
    isDesktopTwoCol && heroWidth > 0 ? maxNotchSizeForWidth(heroWidth, ringsGap) : ringsMax
  const ringsSize = isDesktopTwoCol
    ? Math.max(avatarSize + 40, Math.min(ringsMax, ringsFit))
    : ringsMax
  const bridgeHalf = isPhone ? 8 : 12
  const phoneOrbitCx = 96
  const phoneCornerOffset = -(phoneOrbitCx - 1)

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
            size={isDesktopTwoCol ? 136 : 80}
            interactive={true}
            followCursor={true}
            ariaLabel="Your Sema companion"
          />
        </div>
      )}
    </div>
  )

  const topHeroNotchedTab = (
    <NotchedIsland
      as="header"
      className="sx-profile-hero-top"
      notchSize={ringsSize}
      notchGap={ringsGap}
      notchAlign={isDesktopTwoCol ? 'bottom-center' : 'bottom-left'}
      notchOffset={isDesktopTwoCol ? 0 : phoneCornerOffset}
      notchOffsetY={bridgeHalf}
      data-testid="profile-hero"
    >
      <div className="sx-profile-hero-identity">
        <h1 data-testid="profile-display-name">{displayName}</h1>
        <p className="sx-profile-subtitle">{syncSubtitle}</p>

        <div className="sx-profile-hero-actions">
          {account ? (
            <>
              {auth.isClerkActive && (
                <Button
                  variant="outline"
                  size="compact"
                  data-testid="profile-manage-account"
                  onClick={() => auth.openAccount()}
                >
                  <UserCog size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Manage account</span>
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
                  onNotice?.('Signed out')
                }}
              >
                <LogOut size={15} strokeWidth={2} aria-hidden="true" />
                <span>Sign out</span>
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              data-testid="profile-sign-in"
              onClick={() => {
                if (!auth.isClerkActive) {
                  onNotice?.('Sign-in is not configured in this build')
                  return
                }
                auth.openSignIn()
              }}
            >
              <LogIn size={15} strokeWidth={2} aria-hidden="true" />
              <span>Sign in</span>
            </Button>
          )}
        </div>
      </div>
    </NotchedIsland>
  )

  const orbitBridge = (
    <div className="sx-profile-orbit-bridge">
      <div
        className="sx-profile-hero-orbit-wrap"
        style={
          !isDesktopTwoCol
            ? ({ left: `${phoneOrbitCx}px` } as CSSProperties)
            : undefined
        }
      >
        <ProfileOrbitStage
          ringsSize={ringsSize}
          avatarSize={avatarSize}
          avatar={avatarNode}
          categories={studiedCategories}
          isPhone={!isDesktopTwoCol}
          highlightedCategoryIds={highlightedCategoryIds}
          pinnedCategoryId={pinnedPlanetCategory}
          activeTooltipCategoryId={hoveredPlanetCategory ?? focusedPlanetCategory ?? pinnedPlanetCategory}
          paused={isOrbitPaused}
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
        title="Your progress"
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

  const progressIsland = (
    <Island
      as="section"
      className="sx-profile-progress-island"
      aria-labelledby="profile-progress-heading"
      data-testid="profile-stats-island"
    >
      {progressBody}
    </Island>
  )

  const summaryIsland = (
    <Island
      as="section"
      className="sx-profile-summary-island"
      aria-labelledby="profile-summary-heading"
      data-testid="profile-summary-island"
    >
      <IslandHeader
        title="Learning summary"
        titleId="profile-summary-heading"
        subtitle="Progress, rhythm, and finishes by course"
      />
      <ActivitySummaryPart />
    </Island>
  )

  const desktopPortal = (
    <div
      ref={heroStageRef}
      className="sx-profile-orbit-portal"
      data-testid="profile-orbit-portal"
      data-hero-visible={heroInView && pageVisible ? 'true' : 'false'}
    >
      {topHeroNotchedTab}
      {orbitBridge}
      <NotchedIsland
        as="section"
        className="sx-profile-activity-island sx-profile-portal-bottom"
        notchSize={ringsSize}
        notchGap={ringsGap}
        notchAlign="center"
        notchOffsetY={bridgeHalf}
        aria-labelledby="sx-activity-daily-title"
        data-testid="profile-activity-island"
      >
        <ActivityDailyPart />
      </NotchedIsland>
    </div>
  )

  const phonePortal = (
    <div
      ref={heroStageRef}
      className="sx-profile-orbit-portal is-compact-portal"
      data-testid="profile-orbit-portal"
      data-phone={isPhone ? 'true' : undefined}
      data-hero-visible={heroInView && pageVisible ? 'true' : 'false'}
    >
      {topHeroNotchedTab}
      {orbitBridge}
      <NotchedIsland
        as="section"
        className="sx-profile-progress-island sx-profile-portal-bottom sx-profile-phone-pie"
        notchSize={ringsSize}
        notchGap={ringsGap}
        notchAlign="top-left"
        notchOffset={phoneCornerOffset}
        notchOffsetY={bridgeHalf}
        aria-labelledby="profile-progress-heading"
        data-testid="profile-stats-island"
      >
        {progressBody}
      </NotchedIsland>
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
        title="Your courses and tools"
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
            Manage or remove
          </a>
        }
      />

      {installedItems.length > 0 ? (
        <Lane
          ariaLabel="Your courses and tools"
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
            label: 'Add a course',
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
      <IslandHeader title="Account and this device" titleId="profile-storage-heading" />

      {/* Section A: Storage and Backup */}
      <div className="sx-profile-rows">
        <div className="sx-profile-row">
          <div className="sx-profile-row-copy">
            <p className="sx-profile-row-title">
              <HardDrive size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Saved on this device</span>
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
            <span>Download backup</span>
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
                    <span>Confirm clear</span>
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
                  <span>Clear progress</span>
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
            <p className="sx-profile-row-title">Remove courses or tools</p>
            <span className="sx-profile-row-meta">
              Uninstall a course or extension without losing your progress.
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
            <p className="sx-profile-row-title is-danger">Delete account data</p>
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
            <span>Delete account data</span>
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
      data-layout={isDesktopTwoCol ? 'two-col' : 'stack'}
    >
      <ActivityProvider
        courses={timelineCourses}
        todayKey={todayKey}
        fixtureRecords={timelineFixtureRecords}
      >
        {isDesktopTwoCol ? (
          <div className="sx-profile-columns">
            <div className="sx-profile-main-col">
              {desktopPortal}
              {lessonsOverTimeIsland}
              {sessionsIsland}
              {installedIsland}
            </div>
            <aside className="sx-profile-side-col" aria-label="Progress and account">
              {progressIsland}
              {summaryIsland}
              {accountIsland}
            </aside>
          </div>
        ) : (
          <>
            {phonePortal}
            {summaryIsland}
            {activityIsland}
            {lessonsOverTimeIsland}
            {sessionsIsland}
            {installedIsland}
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
        confirmLabel={deletingAccountData ? 'Deleting...' : 'Delete account data'}
        onConfirm={() => void handleConfirmDeleteAccountData()}
        onCancel={() => {
          if (!deletingAccountData) setConfirmDeleteAccountOpen(false)
        }}
        testId="delete-account-data-dialog"
      />
    </section>
  )
}
