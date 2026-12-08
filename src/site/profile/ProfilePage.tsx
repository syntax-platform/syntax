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
import { CountMark } from '../ui/countMark'
import { Island } from '../ui/island'
import { computeStreakStats } from '../courses/streak'
import { ProfileOrbit, formatBytes, measureLocalStorageBytes } from './ProfileOrbit'
import './profile.css'

/** Browsers give a site about 5 MB of localStorage. */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024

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

  const orbitPlanets = useMemo(
    () => courses.slice(0, 6).map(course => ({ id: course.id, name: course.name, hue: course.cover.hue })),
    [courses],
  )

  const storageBytes = useMemo(() => {
    void progressRev
    return measureLocalStorageBytes()
  }, [progressRev])

  return (
    <section className="sx-profile-page" aria-label="Profile" data-testid="page-profile">
      {/* Hero identity island */}
      <Island as="header" className="sx-profile-hero" data-testid="profile-hero">
        <ProfileOrbit planets={orbitPlanets}>
          <div className="sx-profile-avatar-fallback">G</div>
          <div className="sx-profile-sema-chip" title="Your Sema companion">
            <Sema
              state="idle"
              shape={prefs.semaShape}
              tail={prefs.semaTail}
              expression={prefs.semaExpression}
              size={34}
              followCursor={false}
              decorative={true}
            />
          </div>
        </ProfileOrbit>

        <div className="sx-profile-titles">
          <h1>Guest learner</h1>
          <p className="sx-profile-subtitle">
            Your courses, progress, and settings are saved on this device.
          </p>
        </div>
      </Island>

      <div className="sx-profile-overview">
      {/* 4-card summary row (rebuilt from origin/main ProfilePage) */}
      <section
        className="sx-profile-stats-grid"
        aria-label="Learning statistics"
        data-testid="profile-summary-stats"
      >
        <Island as="div" className="sx-profile-stat-card">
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
        </Island>

        <Island as="div" className="sx-profile-stat-card">
          <span className="sx-profile-stat-label">Days active</span>
          <strong className="sx-profile-stat-value" data-testid="profile-days-active">
            {stats.daysActive}
          </strong>
          <span className="sx-profile-stat-sub">
            {stats.lessonsFinished} {stats.lessonsFinished === 1 ? 'lesson' : 'lessons'} finished
          </span>
        </Island>

        <Island as="div" className="sx-profile-stat-card">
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
        </Island>

        <Island as="div" className="sx-profile-stat-card">
          <span className="sx-profile-stat-label">Courses finished</span>
          <strong className="sx-profile-stat-value" data-testid="profile-finished-count">
            {stats.coursesFinished}
          </strong>
          <span className="sx-profile-stat-sub">
            {stats.coursesInProgress} in progress
          </span>
        </Island>
      </section>

      {/* Big circle from Home (reused LearningStatsIsland + ProgressDonut) */}
      <LearningStatsIsland
        stats={stats}
        heading="Your progress"
        testId="profile-stats-island"
      />
      </div>

      {/* Activity heatmap and sessions chart (reused ActivityTimeline) */}
      <Island as="div" className="sx-profile-activity-island" data-testid="profile-activity-island">
        <ActivityTimeline
          courses={timelineCourses}
          todayKey={todayKey}
          fixtureRecords={timelineFixtureRecords}
        />
      </Island>

      {/* Installed courses and tools */}
      {installedItems.length > 0 && (
        <Island
          className="sx-profile-section"
          aria-labelledby="profile-installed-heading"
          data-testid="profile-installed-section"
        >
          <div className="sx-profile-section-head">
            <div className="sx-island-heading-row">
              <h2 id="profile-installed-heading">Your courses and tools</h2>
              <CountMark>{totalInstalledCount}</CountMark>
            </div>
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
        </Island>
      )}

      {/* Device storage & saved course data */}
      <Island
        className="sx-profile-section"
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
                Progress, preferences, and added courses stay in this browser.
              </span>
              {storageBytes !== null && storageBytes > 0 && (
                <div className="sx-profile-meter" data-testid="profile-storage-meter">
                  <span className="sx-profile-meter-track" aria-hidden="true">
                    <span
                      className="sx-profile-meter-fill"
                      style={{ transform: `scaleX(${Math.min(1, Math.max(0.01, storageBytes / STORAGE_BUDGET_BYTES))})` }}
                    />
                  </span>
                  <span className="sx-profile-meter-label">
                    {formatBytes(storageBytes)} of about {formatBytes(STORAGE_BUDGET_BYTES)}
                  </span>
                </div>
              )}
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
      </Island>
    </section>
  )
}
