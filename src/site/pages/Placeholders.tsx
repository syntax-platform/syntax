import { useEffect, useMemo } from 'react'
import { LearningStatsIsland } from '../components/ProgressDonut'
import {
  computeLearningStats,
  getDefaultSampleActivityRecords,
  readLocalLessonActivityRecords,
  siteCoursesToStatInputs,
  toLocalDayKey,
  useSiteCourses,
} from '../courses'
import { logWarn } from '../log'

interface NavigateProps {
  onNavigate: (path: string) => void
  samplesOverride?: boolean
}

export function ProfilePlaceholder({ onNavigate, samplesOverride }: NavigateProps) {
  const { courses, samplesEnabled } = useSiteCourses({ samples: samplesOverride })

  const activityRecords = useMemo(() => {
    const local = readLocalLessonActivityRecords()
    if (samplesEnabled && local.length === 0) {
      return getDefaultSampleActivityRecords({ samples: true, todayKey: toLocalDayKey() })
    }
    return local
  }, [samplesEnabled])

  const stats = useMemo(
    () =>
      computeLearningStats({
        courses: siteCoursesToStatInputs(courses),
        activityRecords,
      }),
    [courses, activityRecords],
  )

  return (
    <section className="sx-placeholder-stack" data-testid="page-profile">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Profile</h1>
        <a
          href="#/settings"
          className="sx-page-action-link sx-desk-only-action sx-pressable"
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

      <LearningStatsIsland
        stats={stats}
        heading="Your progress"
        testId="profile-stats-island"
      />

      <p className="sx-placeholder-copy">
        Your progress is saved on this device. Account settings and device backups are being
        rebuilt here.
      </p>
    </section>
  )
}

export function NotHerePage({
  path,
  onNavigate,
}: NavigateProps & { path: string }) {
  useEffect(() => {
    logWarn('navigation', 'navigation.not_found', `No screen matched "${path}".`, { path })
  }, [path])

  return (
    <section className="sx-state-block" data-testid="page-not-here">
      <h1 className="sx-state-heading">There&apos;s nothing at this address.</h1>
      <p className="sx-state-copy">It may have moved, or the link may be wrong.</p>
      <div className="sx-state-actions">
        <a
          href="#/"
          className="sx-site-btn-primary sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/')
          }}
        >
          Go Home
        </a>
        <a
          href="#/library"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/library')
          }}
        >
          Open your Library
        </a>
      </div>
    </section>
  )
}
