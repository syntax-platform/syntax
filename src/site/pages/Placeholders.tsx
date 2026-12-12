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
import { logWarn } from '../core/log'
import { StateBlock } from '../ui/state'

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
        heading="Your Progress"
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
    <section className="sx-not-here-page">
      <StateBlock
        art="not-found"
        title="There's nothing at this address."
        description="It may have moved, or the link may be wrong."
        primaryAction={{
          label: 'Go Home',
          onClick: () => onNavigate('/'),
          variant: 'primary',
        }}
        secondaryAction={{
          label: 'Open Your Library',
          onClick: () => onNavigate('/library'),
          variant: 'outline',
        }}
        role="status"
        testId="page-not-here"
      />
    </section>
  )
}
