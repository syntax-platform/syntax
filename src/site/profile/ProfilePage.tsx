import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Download, LogOut, RefreshCw, Trash2, UserCog } from 'lucide-react'
import { useSearch } from 'wouter'
import { useAuthActions } from '../core/auth/clerkAuth'
import { useCloudSync } from '../core/sync/clerkSync'
import { resolveCourseChartColor } from '../components/courseColors'
import { ProgressDonut } from '../components/ProgressDonut'
import {
  computeLearningStats,
  deleteCourseProgress,
  finishedLessonCount,
  finishedLessonRecords,
  getDefaultSampleActivityRecords,
  readAllCourseProgress,
  readLeftLibrary,
  readLocalLessonActivityRecords,
  siteCoursesToStatInputs,
  toLocalDayKey,
  useSiteCourses,
} from '../courses'
import { computeStreakStats, lastSevenDayCounts } from '../courses/streak'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo, logWarn } from '../core/log'
import { downloadSyntaxBackup } from '../search/searchData'
import { RestoreBackupButton } from './RestoreBackupButton'
import { Sema } from '../sema/Sema'
import { useGlance, usePointerIdle } from '../sema/useGlance'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import {
  ActivityDailyPart,
  ActivityLessonsOverTimePart,
  ActivityProvider,
  ActivitySessionsPart,
} from '../ui/activity/ActivityTimeline'
import { CourseCard } from '../ui/card'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader } from '../ui/island'
import { Key } from '../ui/key/Key'
import { Lane } from '../ui/lane'
import { normalizeCategoryKey, resolveCategory } from '../ui/planet'
import {
  formatBytes,
  measureLocalStorageBytes,
  type StudiedCategoryPlanet,
} from './ProfileOrbit'
import { AVATAR_PX, ProfileHero } from './ProfileHero'
import { leaveDemo, useAccountMode, useAccountState } from '../account/accountState'
import { ProfileTabs } from './ProfileTabs'
import { ProfileSignedOut } from './ProfileSignedOut'
import { buildEarnedCollectorCards, useSiteDarkTheme } from '../library/cards/earnedCards'
import { HoloCard, HoloCardPopover } from '../library/cards/HoloCard'
import type { SceneMeta } from '../library/cards/engine/scenes'
import './profile.css'

/** Browsers give a site about 5 MB of localStorage. */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024
const PHONE_MEDIA_QUERY = '(max-width: 767px)'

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
  const viewportHeight = useViewportHeight()
  const [heroVisible, setHeroVisible] = useState(true)
  const { courses, allKnown, samplesEnabled } = useSiteCourses({
    samples: samplesOverride,
  })
  // The Clerk account, or the demo's made-up learner (account/accountState.ts).
  const { account, mode: accountMode } = useAccountState()
  const isDemo = accountMode === 'demo'
  const auth = useAuthActions()
  const cloudSync = useCloudSync()
  const [deleteProgressCourseId, setDeleteProgressCourseId] = useState<string | null>(null)
  const [confirmDeleteAccountOpen, setConfirmDeleteAccountOpen] = useState(false)
  const [deletingAccountData, setDeletingAccountData] = useState(false)
  const [progressRev, setProgressRev] = useState(0)
  const [semaHovered, setSemaHovered] = useState(false)
  const [heroCard, setHeroCard] = useState<{ meta: SceneMeta; rect: DOMRect } | null>(null)
  const searchString = useSearch()
  const isDarkTheme = useSiteDarkTheme()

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
        groupBy: 'subject',
      }),
    [courses, activityRecords, todayKey],
  )

  const streaks = useMemo(
    () => computeStreakStats(activityRecords, todayKey),
    [activityRecords, todayKey],
  )

  // The last seven days, today last (the same seven days as Home's days in a
  // row tile), each with the name of its day.
  const week = useMemo(() => {
    const counts = lastSevenDayCounts(activityRecords, todayKey)
    return counts.map((count, i) => {
      const date = new Date(`${todayKey}T12:00`)
      date.setDate(date.getDate() - (counts.length - 1 - i))
      return { count, day: date.toLocaleDateString('en-US', { weekday: 'long' }) }
    })
  }, [activityRecords, todayKey])
  const lessonsThisWeek = week.reduce((sum, item) => sum + item.count, 0)

  const finishedCourses = useMemo(
    () =>
      courses.filter(
        course => course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length,
      ),
    [courses],
  )

  const earnedCards = useMemo(
    () =>
      buildEarnedCollectorCards(
        courses.map(course => ({
          id: course.id,
          name: course.name,
          subject: course.subject,
          hue: course.cover.hue,
          finished: course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length,
        })),
        { includeDemoAccolades: isDemo },
      ),
    [courses, isDemo],
  )

  useEffect(() => {
    const clean = searchString.startsWith('?') ? searchString.slice(1) : searchString
    if (new URLSearchParams(clean).get('section') !== 'collection') return
    const timer = window.setTimeout(() => {
      document.getElementById('profile-card-collection')?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'start',
      })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [searchString])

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

  const savedProgressRows = useMemo(() => {
    void progressRev
    const map = readAllCourseProgress()
    const left = readLeftLibrary()
    const inLibrary = new Set(courses.map(course => course.id))
    const courseById = new Map(allKnown.map(c => [c.id, c]))
    const ids = new Set<string>([...Object.keys(map), ...left])
    const rows: {
      courseId: string
      name: string
      progressText: string
      hasSaved: boolean
      path: string | null
    }[] = []
    for (const courseId of ids) {
      const entry = map[courseId]
      const course = courseById.get(courseId)
      const hasSaved = Boolean(entry && (entry.completedLessonIds.length > 0 || entry.lastOpenedAt !== null))
      const leftOut = left.has(courseId) || (!inLibrary.has(courseId) && hasSaved)
      if (!hasSaved && !left.has(courseId)) continue
      if (!course && !hasSaved) continue
      const total = course?.lessons.length ?? 0
      const done = course
        ? finishedLessonCount({
            lessons: course.lessons,
            progress: entry ?? course.progress,
          })
        : (entry?.completedLessonIds.length ?? 0)
      const countText =
        total > 0
          ? `${done} of ${total} ${total === 1 ? 'lesson' : 'lessons'} finished`
          : done > 0
            ? `${done} ${done === 1 ? 'lesson' : 'lessons'} finished`
            : ''
      const progressText = leftOut
        ? countText
          ? `Not in your Library yet. ${countText}`
          : 'Not in your Library yet.'
        : countText || 'Opened on this device'
      rows.push({
        courseId,
        name: course?.name ?? courseId,
        progressText,
        hasSaved,
        path: leftOut && course ? `/course/${encodeURIComponent(courseId)}` : null,
      })
    }
    return rows
  }, [allKnown, courses, progressRev])

  const storageBytes = useMemo(() => {
    void progressRev
    return measureLocalStorageBytes()
  }, [progressRev])

  const deleteProgressRow =
    savedProgressRows.find(row => row.courseId === deleteProgressCourseId) ?? null

  // An account without a name shows its progress as the title, in the map's
  // one way to say it ("4 of 16 lessons"; map 7: never "Guest learner").
  const progressTitle =
    stats.totalLessons > 0
      ? `${stats.lessonsFinished} of ${stats.totalLessons} ${
          stats.totalLessons === 1 ? 'lesson' : 'lessons'
        }`
      : 'Profile'
  const displayName = account?.displayName ?? progressTitle

  // Where this account stands, under the name and in Account.
  const identityStatus = useMemo((): { label: string; tone: 'ok' | 'note' | 'plain' } => {
    if (isDemo) return { label: 'Demo Account', tone: 'note' }
    if (!account) return { label: 'On This Device', tone: 'plain' }
    if (cloudSync.status === 'syncing') return { label: 'Saving', tone: 'ok' }
    if (cloudSync.status === 'error') return { label: 'Not Saved Yet', tone: 'note' }
    return { label: 'Saved to Your Account', tone: 'ok' }
  }, [account, isDemo, cloudSync.status])

  const identityLine = useMemo(() => {
    if (isDemo) return 'Nothing you do here is kept.'
    if (!account) return 'Saved on this device. Sign in to keep it on every device.'
    if (cloudSync.status === 'error') {
      return account.email
        ? `${account.email}. Your work is still on this device. Save to Your Account when you are online.`
        : 'Your work is still on this device. Save to Your Account when you are online.'
    }
    return account.email ?? 'Your progress follows you to every device.'
  }, [account, isDemo, cloudSync.status])

  const statusLine = (
    <p className="sx-profile-id-status sx-pt-who" data-tone={identityStatus.tone} data-testid="profile-status">
      <span className="sx-profile-id-dot" aria-hidden="true" />
      <span>{identityStatus.label}</span>
    </p>
  )

  const signOut = () => {
    void auth.signOut()
    onNotice?.('Signed out. Your progress stays on this device.')
  }

  // Your Account: where this is kept, and the account's buttons.
  const yourAccountIsland = (
    <Island as="section" aria-labelledby="profile-account-heading" data-testid="profile-account">
      <IslandHeader title="Your Account" titleId="profile-account-heading" />
      {statusLine}
      <p className="sx-profile-subtitle" data-testid="profile-sync-line">
        {identityLine}
      </p>
      <div className="sx-pt-actions" data-testid="profile-account-actions">
        {isDemo ? (
          <Key
            size="small"
            width="words"
            data-testid="profile-leave-demo"
            onClick={() => {
              leaveDemo('menu')
              onNotice?.('Left the demo. Your own progress is back.')
            }}
          >
            <LogOut strokeWidth={2} aria-hidden="true" />
            Leave the Demo
          </Key>
        ) : (
          <>
            {account && auth.isClerkActive && (
              <>
                <Key size="small" width="words" data-testid="profile-manage-account" onClick={() => auth.openAccount()}>
                  <UserCog strokeWidth={2} aria-hidden="true" />
                  Manage Account
                </Key>
                <Key
                  size="small"
                  width="words"
                  tone="quiet"
                  data-testid="profile-sync-now"
                  disabled={cloudSync.status === 'syncing'}
                  onClick={() => void auth.syncNow()}
                >
                  <RefreshCw strokeWidth={2} aria-hidden="true" />
                  {cloudSync.status === 'syncing' ? 'Saving' : 'Save to Your Account'}
                </Key>
              </>
            )}
            <Key size="small" width="words" tone="quiet" data-testid="profile-sign-out" onClick={signOut}>
              <LogOut strokeWidth={2} aria-hidden="true" />
              Sign Out
            </Key>
          </>
        )}
      </div>
    </Island>
  )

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

  // Statistics leads with four numbers, each said once on Profile.
  const figures = [
    {
      key: 'lessonsFinished',
      value: stats.lessonsFinished,
      label: stats.lessonsFinished === 1 ? 'Lesson Finished' : 'Lessons Finished',
    },
    {
      key: 'coursesFinished',
      value: stats.coursesFinished,
      label: stats.coursesFinished === 1 ? 'Course Finished' : 'Courses Finished',
    },
    {
      key: 'daysActive',
      value: stats.daysActive,
      label: stats.daysActive === 1 ? 'Day You Learned' : 'Days You Learned',
    },
    { key: 'bestStreak', value: streaks.bestStreak, label: 'Most Days in a Row' },
  ] as const

  // How far into each course it is, furthest first. Overview's ring already
  // compares the subjects with each other.
  const courseRows = useMemo(
    () =>
      courses
        .filter(course => course.lessons.length > 0 && finishedLessonCount(course) > 0)
        .map(course => ({
          course,
          done: Math.min(finishedLessonCount(course), course.lessons.length),
          color: resolveCourseChartColor({ courseId: course.id, hue: course.cover.hue }),
        }))
        .sort((a, b) => b.done / b.course.lessons.length - a.done / a.course.lessons.length),
    [courses],
  )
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

  // The hero: one huge orbit, the name, and where this is kept. The account's
  // buttons are in Account.
  const heroSection = (
    <ProfileHero
      avatar={avatarNode}
      avatarSize={avatarSize}
      categories={studiedCategories}
      isPhone={isPhone}
      viewportHeight={viewportHeight}
      heightReserve={isPhone ? 330 : 300}
      maxRings={{ desk: 600, phone: 480 }}
      highlightedCategoryIds={highlightedCategoryIds}
      pinnedCategoryId={pinnedPlanetCategory}
      activeTooltipCategoryId={hoveredPlanetCategory ?? focusedPlanetCategory ?? pinnedPlanetCategory}
      slowed={isOrbitSlowed}
      onPlanetHover={setHoveredPlanetCategory}
      onPlanetFocus={setFocusedPlanetCategory}
      onPlanetToggle={handlePlanetToggle}
      onVisibleChange={setHeroVisible}
    >
      <div className="sx-profile-hero-identity" data-testid="profile-identity">
        <h1 className="sx-profile-id-name" data-testid="profile-display-name">
          {displayName}
        </h1>
        {statusLine}
      </div>
    </ProfileHero>
  )

  // Your Progress is the number card. On a wide desk it sits in the
  // right-hand column with the account, which is where #132 to #170 put
  // them. The activity and its charts stay with the person, on the left.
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
            lessonsInAll={stats.totalLessons}
          />
        </div>
      </div>
    </Island>
  )

  const weekIsland = (
    <Island as="section" aria-labelledby="profile-week-heading" data-testid="profile-week">
      <IslandHeader
        title="This Week"
        titleId="profile-week-heading"
        subtitle={
          lessonsThisWeek === 0
            ? 'Finish a lesson and the day fills in.'
            : `+${lessonsThisWeek} ${lessonsThisWeek === 1 ? 'lesson' : 'lessons'} in the last 7 days`
        }
      />
      <ol className="sx-pt-week">
        {week.map((item, i) => (
          <li
            key={item.day}
            className="sx-pt-day"
            data-done={item.count > 0 || undefined}
            data-today={i === week.length - 1 || undefined}
          >
            <b aria-hidden="true">{item.count ? `+${item.count}` : '0'}</b>
            <span aria-hidden="true">{item.day.slice(0, 3)}</span>
            <span className="sx-sr-only">{`${item.day}: ${item.count} ${item.count === 1 ? 'lesson' : 'lessons'}`}</span>
          </li>
        ))}
      </ol>
    </Island>
  )

  const collectionIsland = (
    <Island
      as="section"
      id="profile-card-collection"
      className="sx-profile-section"
      aria-labelledby="profile-collection-heading"
      data-testid="profile-card-collection"
    >
      <IslandHeader
        title="Card Collection"
        titleId="profile-collection-heading"
        subtitle="Collector cards earned by finishing courses. Tap any card to inspect and flip it."
      />
      {earnedCards.length > 0 ? (
        <div className="sx-profile-cards-grid" data-testid="profile-cards-grid">
          {earnedCards.map(meta => (
            <div key={meta.id} className="sx-profile-card-slot">
              <HoloCard
                meta={meta}
                dark={isDarkTheme}
                forceUnlocked={true}
                onSelect={(selected, rect) => setHeroCard({ meta: selected, rect })}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="sx-pt-none">Finish a course to earn its collector card here.</p>
      )}
    </Island>
  )

  const finishedIsland = (
    <Island
      as="section"
      className="sx-profile-section"
      aria-labelledby="profile-finished-heading"
      data-testid="profile-finished"
    >
      <IslandHeader title="Courses You Finished" titleId="profile-finished-heading" />
      {finishedCourses.length > 0 ? (
        <Lane ariaLabel="Courses You Finished" size="compact" testId="profile-finished-lane">
          {finishedCourses.map(course => (
            <div key={course.id} className="sx-profile-lane-item">
              <CourseCard
                course={siteCourseToLibraryCourse(course)}
                href={`#/course/${encodeURIComponent(course.id)}`}
                meta={`${course.lessons.length} ${course.lessons.length === 1 ? 'lesson' : 'lessons'}`}
                showBadgeSlot={false}
                showProgressLine={false}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  logInfo('course', 'course.opened', `Opened course "${course.name}" from Profile.`, {
                    courseId: course.id,
                    courseName: course.name,
                    source: 'profile',
                  })
                  onNavigate(`/course/${encodeURIComponent(course.id)}`)
                }}
              />
            </div>
          ))}
        </Lane>
      ) : (
        <p className="sx-pt-none">Finish every lesson in a course and it stands here.</p>
      )}
    </Island>
  )

  const figuresIsland = (
    <Island as="section" aria-label="In Numbers" data-testid="profile-figures">
      <dl className="sx-pt-figures" data-testid="profile-summary-stats">
        {figures.map(item => (
          <div key={item.key} className="sx-pt-figure">
            <dt>{item.label}</dt>
            <dd data-testid={`stat-value-${item.key}`}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </Island>
  )

  const byCourseIsland = (
    <Island as="section" aria-labelledby="profile-by-course-heading" data-testid="profile-by-course">
      <IslandHeader title="Progress by Course" titleId="profile-by-course-heading" />
      {courseRows.length > 0 ? (
        <ol className="sx-pt-courses">
          {courseRows.map(({ course, done, color }) => (
            <li
              key={course.id}
              className="sx-pt-course"
              style={{ '--course-color-light': color.light, '--course-color-dark': color.dark } as CSSProperties}
            >
              <span className="sx-pt-course-name">{course.name}</span>
              <span className="sx-pt-course-count">
                {`${done} of ${course.lessons.length}`}
                <span className="sx-sr-only"> lessons finished</span>
              </span>
              <span className="sx-pt-course-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${done / course.lessons.length})` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="sx-pt-none">Finish a lesson to see it here.</p>
      )}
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

  // This Device: what this browser holds, and a backup of it.
  const deviceIsland = (
    <Island as="section" aria-labelledby="profile-storage-heading" data-testid="profile-storage-section">
      <IslandHeader
        title="This Device"
        titleId="profile-storage-heading"
        subtitle="Progress, settings and added courses are kept in this browser."
      />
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
      <div className="sx-pt-actions">
        <Key
          size="small"
          width="words"
          tone="quiet"
          data-testid="profile-download-backup"
          onClick={() => {
            if (downloadSyntaxBackup()) {
              onNotice?.('Backup downloaded')
            } else {
              const message = 'Could not make a backup. Check your browser settings and try again.'
              logWarn('course', 'course.backup_failed', message)
              onNotice?.(message)
            }
          }}
        >
          <Download strokeWidth={2} aria-hidden="true" />
          Download a Backup
        </Key>
        <RestoreBackupButton onNotice={onNotice} />
      </div>
    </Island>
  )

  // Saved Progress: each course's progress, kept when the course leaves the
  // Library, and deleted here.
  const savedIsland = (
    <Island as="section" aria-labelledby="profile-saved-heading" data-testid="profile-saved">
      <div className="sx-pt-head">
        <IslandHeader
          title="Saved Progress"
          titleId="profile-saved-heading"
          subtitle="Removing a course from your Library keeps its progress. Delete it here."
        />
        <Key
          size="small"
          width="words"
          tone="quiet"
          data-testid="profile-open-extensions"
          onClick={() => onNavigate('/settings/extensions')}
        >
          Courses and Tools
        </Key>
      </div>
      {savedProgressRows.length > 0 ? (
        <div className="sx-profile-rows">
          {savedProgressRows.map(row => (
            <div key={row.courseId} className="sx-profile-row" data-testid={`profile-saved-course-${row.courseId}`}>
              {row.path ? (
                <a
                  href={`#${row.path}`}
                  className="sx-profile-row-copy"
                  data-testid={`profile-saved-open-${row.courseId}`}
                  onClick={event => {
                    event.preventDefault()
                    onNavigate(row.path!)
                  }}
                >
                  <span className="sx-profile-row-title">{row.name}</span>
                  <span className="sx-profile-row-meta">{row.progressText}</span>
                </a>
              ) : (
                <div className="sx-profile-row-copy">
                  <p className="sx-profile-row-title">{row.name}</p>
                  <span className="sx-profile-row-meta">{row.progressText}</span>
                </div>
              )}
              {row.hasSaved && (
                <Key
                  size="small"
                  width="words"
                  tone="quiet"
                  aria-label={`Delete saved progress for ${row.name}`}
                  data-testid={`profile-delete-${row.courseId}`}
                  onClick={() => setDeleteProgressCourseId(row.courseId)}
                >
                  Delete
                </Key>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="sx-pt-none">Nothing saved yet. Open a lesson and it shows up here.</p>
      )}
    </Island>
  )

  // Delete Everything stands alone at the end.
  const dangerIsland = (
    <Island
      as="section"
      className="sx-pt-danger"
      aria-labelledby="profile-danger-heading"
      data-testid="profile-danger-zone"
    >
      <IslandHeader
        title="Delete Everything"
        titleId="profile-danger-heading"
        subtitle={
          account
            ? 'Clears your courses, progress, activity and settings from your account and this device. It cannot be undone.'
            : 'Clears your courses, progress, activity and settings. It cannot be undone.'
        }
      />
      <Key
        size="small"
        width="words"
        tone="danger"
        data-testid="profile-delete-account-data"
        disabled={deletingAccountData}
        onClick={() => setConfirmDeleteAccountOpen(true)}
      >
        <Trash2 strokeWidth={2} aria-hidden="true" />
        Delete Account Data
      </Key>
    </Island>
  )

  const chartPair = (
    <div className="sx-profile-chart-pair" data-testid="profile-chart-pair">
      {lessonsOverTimeIsland}
      {sessionsIsland}
    </div>
  )

  return (
    <section className="sx-profile-page" aria-label="Profile" data-testid="page-profile">
      <ActivityProvider
        courses={timelineCourses}
        todayKey={todayKey}
        fixtureRecords={activityRecords}
      >
        <ProfileTabs onNavigate={onNavigate}>
          {tab =>
            tab === 'overview' ? (
              <div className="sx-pt-stack">
                <div className="sx-pt-overview">
                  {heroSection}
                  <aside className="sx-profile-side-col" aria-label="Progress">
                    {progressIsland}
                    {weekIsland}
                  </aside>
                </div>
                {collectionIsland}
                {finishedIsland}
              </div>
            ) : tab === 'statistics' ? (
              <div className="sx-pt-stack">
                {figuresIsland}
                {activityIsland}
                {chartPair}
                {byCourseIsland}
              </div>
            ) : (
              <div className="sx-pt-stack">
                <div className="sx-pt-account">
                  {yourAccountIsland}
                  {deviceIsland}
                </div>
                {savedIsland}
                {dangerIsland}
              </div>
            )
          }
        </ProfileTabs>
      </ActivityProvider>

      <ConfirmDialog
        open={deleteProgressRow !== null}
        title="Delete progress?"
        body={
          deleteProgressRow
            ? `Saved progress for ${deleteProgressRow.name} is deleted for good.`
            : ''
        }
        confirmLabel="Delete Progress"
        confirmTone="danger"
        onConfirm={() => {
          if (!deleteProgressRow) return
          const row = deleteProgressRow
          setDeleteProgressCourseId(null)
          if (!deleteCourseProgress(row.courseId)) {
            const message = 'Could not delete your progress. Check your browser settings and try again.'
            logWarn('course', 'course.progress_delete_failed', message, { courseId: row.courseId })
            onNotice?.(message)
            return
          }
          setProgressRev(r => r + 1)
          logInfo(
            'course',
            'course.progress_cleared',
            `Deleted saved progress for "${row.name}".`,
            { courseId: row.courseId, courseName: row.name, source: 'profile' },
          )
          onNotice?.(`Deleted progress for ${row.name}`)
        }}
        onCancel={() => setDeleteProgressCourseId(null)}
        testId="profile-delete-progress-dialog"
      />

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
      {heroCard && (
        <HoloCardPopover
          meta={heroCard.meta}
          originRect={heroCard.rect}
          dark={isDarkTheme}
          slow={false}
          onClose={() => setHeroCard(null)}
        />
      )}
    </section>
  )
}
