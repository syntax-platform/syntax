// Your Courses tab inside Syntax Create: calm status line, search when > 6 courses, and the course grid.
import { useMemo, useState } from 'react'
import { ExternalLink, Globe, Lock, Search } from 'lucide-react'
import { CapsuleControl } from '../../ui/tabs'
import { StandingChip, standingOf, type Standing } from './trial/manage'
import { AiMark } from '../../ai/AiMark'
import { isIdle, useIdleClock } from '../../ai/presence'
import type { AiConnection } from '../../ai/types'
import { CourseCover } from '../../components/CourseCover'
import { Button, TextInput } from '../../ui/action'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { StateBlock } from '../../ui/state'
import { coverOfMade, type MadeCourse } from './createClient'
import { aiHrefForName, formatChanged } from './spaceHelpers'

export function YourCoursesTab({
  courses,
  loading,
  error,
  connected,
  isConnecting,
  isOffline,
  isSignedOut,
  onOpenCourse,
  onGoConnect,
  onRetry,
  onSignIn,
}: {
  courses: MadeCourse[]
  loading: boolean
  error: string | null
  connected: AiConnection[]
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  onOpenCourse: (id: string) => void
  onGoConnect: () => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [query, setQuery] = useState('')
  const [standing, setStanding] = useState<'all' | Standing>('all')
  const primaryAi = connected[0] ?? null
  const primaryName = primaryAi?.name ?? 'Claude'
  const showSearch = courses.length > 6

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    const shown = standing === 'all' ? courses : courses.filter(item => standingOf(item) === standing)
    if (!clean) return shown
    return shown.filter(
      item =>
        item.name.toLowerCase().includes(clean) ||
        (item.subject?.toLowerCase().includes(clean) ?? false),
    )
  }, [courses, query, standing])

  if (isSignedOut) {
    return (
      <div className="sx-space-center">
        <StateBlock
          title="Sign In to Use Create"
          description="Your AI makes courses inside your own account, so it needs to know they are yours."
          primaryAction={{ label: 'Sign In', onClick: onSignIn }}
        />
      </div>
    )
  }

  return (
    <div className="sx-space-courses" data-testid="space-your-courses">
      <div className="sx-space-plate">
        <div className="sx-space-plate-main">
          <div className="sx-space-plate-top">
            <h1 className="sx-space-title">Your Courses</h1>
            <StatusLine connected={connected} isOffline={isOffline} />
          </div>
        </div>

        <div className="sx-space-head-actions">
          {showSearch && (
            <div className="sx-space-search-wrap">
              <Search className="sx-space-search-icon" size={15} strokeWidth={2} aria-hidden="true" />
              <TextInput
                type="search"
                className="sx-space-search-input"
                placeholder="Find a course"
                aria-label="Find a course"
                value={query}
                onChange={event => setQuery(event.target.value)}
                data-testid="space-course-search"
              />
            </div>
          )}
          {primaryAi && (
            <Key
              tone="quiet"
              size="small"
              width="words"
              href={aiHrefForName(primaryAi.name)}
              target="_blank"
              rel="noreferrer"
              data-testid="space-open-primary-ai"
            >
              Open {primaryAi.name}
              <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
            </Key>
          )}
        </div>
      </div>

      {courses.length > 0 && (
        <CapsuleControl
          className="sx-trial-standing-filter"
          size="small"
          ariaLabel="Show courses"
          value={standing}
          onChange={setStanding}
          choices={[
            { value: 'all', label: 'All', count: courses.length },
            { value: 'draft', label: 'Draft', count: courses.filter(c => standingOf(c) === 'draft').length },
            { value: 'only-you', label: 'Only You', count: courses.filter(c => standingOf(c) === 'only-you').length },
            { value: 'published', label: 'Published', count: courses.filter(c => standingOf(c) === 'published').length },
          ]}
        />
      )}

      {loading ? (
        <LoadingBlock height={180} label="Loading your courses" />
      ) : error && courses.length === 0 ? (
        <StateBlock
          art={isOffline ? 'offline' : 'failed'}
          role="alert"
          title={isOffline ? "You're Offline" : 'Your Courses Could Not Be Loaded'}
          description={error}
          primaryAction={{ label: 'Try Again', onClick: onRetry }}
        />
      ) : isConnecting && courses.length === 0 ? (
        <div className="sx-space-empty-card" data-testid="space-connecting">
          <LoadingBlock height={110} label="Connecting your AI" />
          <p className="sx-space-empty-line">Waiting for your AI to finish connecting.</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="sx-space-empty-card" data-testid="space-empty-courses">
          <StateBlock
            title="Nothing Made Yet"
            description={
              primaryAi
                ? `Ask ${primaryName} for a course on anything, and it will appear here.`
                : 'Connect an AI, then ask it for any course.'
            }
            primaryAction={
              primaryAi
                ? {
                    label: `Open ${primaryName}`,
                    onClick: () => window.open(aiHrefForName(primaryName), '_blank', 'noopener,noreferrer'),
                  }
                : { label: 'Connect an AI', onClick: onGoConnect }
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <StateBlock
          compact
          title="No Matching Courses"
          description={`Nothing in your courses matched "${query.trim()}".`}
          primaryAction={{ label: 'Clear Search', onClick: () => setQuery('') }}
        />
      ) : (
        <ul className="sx-space-grid" data-testid="space-course-grid">
          {filtered.map(course => {
            const cover = coverOfMade(course)
            return (
              <li key={course.id}>
                <button
                  type="button"
                  className="sx-space-card"
                  data-testid={`space-course-card-${course.id}`}
                  onClick={() => onOpenCourse(course.id)}
                >
                  <div className="sx-space-card-cover">
                    <CourseCover
                      course={{
                        id: course.id,
                        name: course.name,
                        completedLessons: 0,
                        totalLessons: Math.max(course.lessons, 1),
                        hasOpenedLesson: false,
                        hue: cover.hue,
                        art: cover.art,
                      }}
                      showBadgeSlot={false}
                      showProgressLine={false}
                    />
                  </div>
                  <span className="sx-space-card-words">
                    <span className="sx-space-card-name" title={course.name}>
                      {course.name}
                    </span>
                    <span className="sx-space-card-meta">
                      {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'} · {formatChanged(course.updatedAt)}
                    </span>
<StandingChip course={course} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/**
 * One quiet line at the top of Your Courses: whether an AI is with Syntax right now, and nothing else. It never says
 * an AI is working or stopped (owner, 2026-12-21): the pages it changes light up softly instead (CourseDetailView).
 */
function StatusLine({
  connected,
  isOffline,
}: {
  connected: AiConnection[]
  isOffline: boolean
}) {
  const here = connected.filter(item => item.connected)
  const now = useIdleClock(here)
  if (isOffline) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">Offline · Showing courses saved on this device</span>
      </div>
    )
  }
  if (here.length === 0) return null
  const idle = here.every(item => isIdle(item, now))
  return (
    <div className="sx-space-status" data-idle={idle || undefined} data-testid="space-status-line" role="status">
      <AiMark name={here[0]!.name} size={24} />
      <span className="sx-space-status-label">{here.map(item => item.name).join(' and ')}</span>
      <span className="sx-space-status-sep" aria-hidden="true">·</span>
      <span className="sx-space-status-text">Connected</span>
      {idle && (
        <>
          <span className="sx-space-status-sep" aria-hidden="true">·</span>
          <span className="sx-space-status-text">Idle</span>
        </>
      )}
    </div>
  )
}
