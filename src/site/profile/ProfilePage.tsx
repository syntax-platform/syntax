import { useMemo, useState } from 'react'
import { Download, ExternalLink, Flame, HardDrive, Trash2, Wrench } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import { LearningStatsIsland } from '../components/ProgressDonut'
import {
  computeLearningStats,
  deleteCourseProgress,
  filterActivityRecordsUpToToday,
  getDefaultSampleActivityRecords,
  parseLocalDayKey,
  readAllCourseProgress,
  readLocalLessonActivityRecords,
  siteCoursesToStatInputs,
  toLocalDayKey,
  useSiteCourses,
  type LessonFinishRecord,
} from '../courses'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../log'
import { downloadSyntaxBackup } from '../search/searchData'
import { Sema } from '../sema/Sema'
import { DEFAULT_SITE_PREFS, type SitePrefs } from '../settings/settingsModel'
import { ActivityTimeline } from '../ui/activity/ActivityTimeline'
import './profile.css'

export interface ProfilePageProps {
  prefs?: SitePrefs
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samplesOverride?: boolean
}

const DAY_MS = 86_400_000

function computeStreakStats(
  records: readonly LessonFinishRecord[],
  todayKey: string,
): { currentStreak: number; bestStreak: number } {
  const valid = filterActivityRecordsUpToToday(records, todayKey)
  if (valid.length === 0) return { currentStreak: 0, bestStreak: 0 }

  const dayUtcs = Array.from(
    new Set(
      valid
        .map(rec => parseLocalDayKey(rec.localDay)?.utcMs)
        .filter((ms): ms is number => typeof ms === 'number'),
    ),
  ).sort((a, b) => a - b)

  if (dayUtcs.length === 0) return { currentStreak: 0, bestStreak: 0 }

  let bestStreak = 0
  let run = 0
  let prev: number | null = null
  for (const ms of dayUtcs) {
    if (prev !== null && ms - prev === DAY_MS) {
      run += 1
    } else {
      run = 1
    }
    if (run > bestStreak) bestStreak = run
    prev = ms
  }

  const todayUtc = parseLocalDayKey(todayKey)?.utcMs
  const daySet = new Set(dayUtcs)
  let currentStreak = 0
  if (todayUtc !== undefined) {
    let cursor = daySet.has(todayUtc)
      ? todayUtc
      : daySet.has(todayUtc - DAY_MS)
        ? todayUtc - DAY_MS
        : null
    while (cursor !== null && daySet.has(cursor)) {
      currentStreak += 1
      cursor -= DAY_MS
    }
  }

  return { currentStreak, bestStreak }
}

export function ProfilePage({
  prefs = DEFAULT_SITE_PREFS,
  onNavigate,
  onNotice,
  samplesOverride,
}: ProfilePageProps) {
  const { courses, allKnown, extensions, samplesEnabled } = useSiteCourses({
    samples: samplesOverride,
  })
  const [confirmClearCourseId, setConfirmClearCourseId] = useState<string | null>(null)
  const [progressRev, setProgressRev] = useState(0)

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

  const toolRecords = useMemo(
    () => extensions.filter(ext => ext.kind === 'tool'),
    [extensions],
  )

  const installedItems = useMemo(() => {
    const courseItems = courses.slice(0, 6).map(course => ({
      kind: 'course' as const,
      id: course.id,
      name: course.name,
      meta: `${course.progress.completedLessonIds.length} of ${course.lessons.length} lessons`,
      cover: siteCourseToLibraryCourse(course),
      path: `/course/${encodeURIComponent(course.id)}`,
    }))
    const remaining = Math.max(0, 6 - courseItems.length)
    const toolItems = toolRecords.slice(0, remaining).map(tool => ({
      kind: 'tool' as const,
      id: tool.id,
      name: tool.name,
      meta: tool.enabled ? 'Tool' : 'Tool · Turned off',
      path: '/settings/extensions',
    }))
    return [...courseItems, ...toolItems]
  }, [courses, toolRecords])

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

  const totalInstalledCount = courses.length + toolRecords.length

  return (
    <section className="sx-profile-page" aria-label="Profile" data-testid="page-profile">
      {/* Hero identity island */}
      <header className="sx-island sx-profile-hero" data-testid="profile-hero">
        <div className="sx-profile-identity">
          <div className="sx-profile-avatar-wrap">
            <div className="sx-profile-avatar-fallback" aria-hidden="true">
              G
            </div>
            <div className="sx-profile-sema-chip" title="Your Sema companion">
              <Sema
                state="idle"
                shape={prefs.semaShape}
                tail={prefs.semaTail}
                expression={prefs.semaExpression}
                size={24}
                followCursor={false}
                decorative={true}
              />
            </div>
          </div>

          <div className="sx-profile-titles">
            <h1>Guest learner</h1>
            <p className="sx-profile-subtitle">
              Your courses, progress, and settings are saved on this device.
            </p>
          </div>
        </div>

        <div className="sx-profile-hero-actions">
          <a
            href="#/settings"
            className="sx-btn-outline sx-desk-only-action sx-pressable"
            data-testid="profile-settings-link"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate('/settings')
            }}
          >
            Settings
          </a>
        </div>
      </header>

      {/* 4-card summary row (rebuilt from origin/main ProfilePage) */}
      <section
        className="sx-profile-stats-grid"
        aria-label="Learning statistics"
        data-testid="profile-summary-stats"
      >
        <div className="sx-island sx-profile-stat-card">
          <span className="sx-profile-stat-label">
            <Flame size={14} strokeWidth={2} aria-hidden="true" />
            <span>Current streak</span>
          </span>
          <strong className="sx-profile-stat-value" data-testid="profile-streak-value">
            {streaks.currentStreak}
          </strong>
          <span className="sx-profile-stat-sub">
            Best: {streaks.bestStreak} {streaks.bestStreak === 1 ? 'day' : 'days'}
          </span>
        </div>

        <div className="sx-island sx-profile-stat-card">
          <span className="sx-profile-stat-label">Days active</span>
          <strong className="sx-profile-stat-value" data-testid="profile-days-active">
            {stats.daysActive}
          </strong>
          <span className="sx-profile-stat-sub">
            {stats.lessonsFinished} {stats.lessonsFinished === 1 ? 'lesson' : 'lessons'} finished
          </span>
        </div>

        <div className="sx-island sx-profile-stat-card">
          <span className="sx-profile-stat-label">Library</span>
          <strong className="sx-profile-stat-value" data-testid="profile-installed-count">
            {totalInstalledCount}
          </strong>
          <span className="sx-profile-stat-sub">
            {courses.length} {courses.length === 1 ? 'course' : 'courses'}
            {toolRecords.length > 0
              ? ` · ${toolRecords.length} ${toolRecords.length === 1 ? 'tool' : 'tools'}`
              : ''}
          </span>
        </div>

        <div className="sx-island sx-profile-stat-card">
          <span className="sx-profile-stat-label">Courses finished</span>
          <strong className="sx-profile-stat-value" data-testid="profile-finished-count">
            {stats.coursesFinished}
          </strong>
          <span className="sx-profile-stat-sub">
            {stats.coursesInProgress} in progress
          </span>
        </div>
      </section>

      {/* Big circle from Home (reused LearningStatsIsland + ProgressDonut) */}
      <LearningStatsIsland
        stats={stats}
        heading="Your progress"
        testId="profile-stats-island"
      />

      {/* Activity heatmap and sessions chart (reused ActivityTimeline) */}
      <div className="sx-island sx-profile-activity-island" data-testid="profile-activity-island">
        <ActivityTimeline
          courses={timelineCourses}
          todayKey={todayKey}
          fixtureRecords={timelineFixtureRecords}
        />
      </div>

      {/* Installed courses and tools */}
      {installedItems.length > 0 && (
        <section
          className="sx-island sx-profile-section"
          aria-labelledby="profile-installed-heading"
          data-testid="profile-installed-section"
        >
          <div className="sx-profile-section-head">
            <h2 id="profile-installed-heading">Your courses and tools</h2>
            <a
              href="#/settings/extensions"
              className="sx-home-see-all sx-pressable"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate('/settings/extensions')
              }}
            >
              Manage all
            </a>
          </div>

          <div className="sx-profile-pkg-grid">
            {installedItems.map(item => (
              <a
                key={`${item.kind}:${item.id}`}
                href={`#${item.path}`}
                className="sx-profile-pkg-card sx-pressable"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  if (item.kind === 'course') {
                    logInfo('course', 'course.opened', `Opened course "${item.name}" from Profile.`, {
                      courseId: item.id,
                      courseName: item.name,
                      source: 'profile',
                    })
                  }
                  onNavigate(item.path)
                }}
              >
                <div className="sx-profile-pkg-thumb" aria-hidden="true">
                  {item.kind === 'course' ? (
                    <CourseCover
                      course={item.cover}
                      showBadgeSlot={false}
                      showProgressLine={false}
                    />
                  ) : (
                    <div className="sx-profile-pkg-tool-icon">
                      <Wrench size={18} strokeWidth={1.8} />
                    </div>
                  )}
                </div>
                <div className="sx-profile-pkg-copy">
                  <span className="sx-profile-pkg-title">
                    <span>{item.name}</span>
                    <ExternalLink size={13} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="sx-profile-pkg-meta">{item.meta}</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Device storage & saved course data */}
      <section
        className="sx-island sx-profile-section"
        aria-labelledby="profile-storage-heading"
        data-testid="profile-storage-section"
      >
        <div className="sx-profile-section-head">
          <h2 id="profile-storage-heading">Device storage and saved data</h2>
        </div>

        <div className="sx-profile-rows">
          <div className="sx-profile-row">
            <div className="sx-profile-row-copy">
              <p className="sx-profile-row-title">
                <HardDrive size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>Saved on this device</span>
              </p>
              <span className="sx-profile-row-meta">
                Progress, preferences, and added courses stay in this browser. Download a JSON copy
                anytime.
              </span>
            </div>
            <button
              type="button"
              className="sx-btn-outline sx-profile-row-btn sx-pressable"
              data-testid="profile-download-backup"
              onClick={() => {
                if (downloadSyntaxBackup()) {
                  onNotice?.('Backup downloaded')
                }
              }}
            >
              <Download size={14} strokeWidth={2} aria-hidden="true" />
              <span>Download backup</span>
            </button>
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
                    <button
                      type="button"
                      className="sx-profile-danger-btn sx-pressable"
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
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      <span>Confirm delete</span>
                    </button>
                    <button
                      type="button"
                      className="sx-btn-quiet sx-profile-row-btn sx-pressable"
                      onClick={() => setConfirmClearCourseId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="sx-btn-quiet sx-profile-row-btn sx-pressable"
                    aria-label={`Delete saved progress for ${row.name}`}
                    data-testid={`profile-clear-${row.courseId}`}
                    onClick={() => setConfirmClearCourseId(row.courseId)}
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                    <span>Delete data</span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </section>
  )
}
