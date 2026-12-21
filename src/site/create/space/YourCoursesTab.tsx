// Your Courses tab inside Syntax Create: calm status line, search when > 6 courses, and the course grid.
import { useMemo, useState } from 'react'
import { Clock, ExternalLink, Globe, Lock, Pencil, Play, Search } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import { isIdle, useIdleClock } from '../../ai/presence'
import type { AiConnection } from '../../ai/types'
import { CourseCover } from '../../components/CourseCover'
import { Button, TextInput } from '../../ui/action'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { StateBlock } from '../../ui/state'
import { coverOfMade, type MadeCourse } from './createClient'
import { aiHrefForName, courseStatusOf, formatChanged, pageCountOf } from './spaceHelpers'

export function YourCoursesTab({
  courses,
  loading,
  error,
  connected,
  isConnecting,
  isOffline,
  isSignedOut,
  onOpenCourse,
  onPlayCourse,
  onEditCourse,
  onPublishCourse,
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
  onPlayCourse?: (course: MadeCourse) => void
  onEditCourse?: (course: MadeCourse) => void
  onPublishCourse?: (course: MadeCourse) => void
  onGoConnect: () => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const [query, setQuery] = useState('')
  const primaryAi = connected[0] ?? null
  const primaryName = primaryAi?.name ?? 'Claude'
  const showSearch = courses.length > 6

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    if (!clean) return courses
    return courses.filter(
      item =>
        item.name.toLowerCase().includes(clean) ||
        (item.subject?.toLowerCase().includes(clean) ?? false),
    )
  }, [courses, query])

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
            const status = courseStatusOf(course)
            const pages = pageCountOf(course)
            return (
              <li key={course.id}>
                <article className="sx-space-card-shell">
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
                        {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'}
                        {pages > 0 ? ` · ${pages} ${pages === 1 ? 'page' : 'pages'}` : ''}
                        {` · ${formatChanged(course.updatedAt)}`}
                      </span>
                      <span
                        className="sx-space-who"
                        data-status={status.kind}
                        data-published={status.kind === 'published' || undefined}
                      >
                        {status.kind === 'published' ? (
                          <Globe size={13} strokeWidth={2} aria-hidden="true" />
                        ) : status.kind === 'changed' ? (
                          <Clock size={13} strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Lock size={13} strokeWidth={2} aria-hidden="true" />
                        )}
                        {status.label}
                      </span>
                    </span>
                  </button>
                  {(onPlayCourse || onEditCourse || onPublishCourse) && (
                    <div className="sx-space-card-actions">
                      {onPlayCourse && (
                        <Button
                          size="compact"
                          variant="quiet"
                          onClick={() => onPlayCourse(course)}
                          data-testid={`space-card-open-${course.id}`}
                        >
                          <Play size={13} strokeWidth={2.2} aria-hidden="true" />
                          Open
                        </Button>
                      )}
                      {onEditCourse && (
                        <Button
                          size="compact"
                          variant="quiet"
                          onClick={() => onEditCourse(course)}
                          data-testid={`space-card-edit-${course.id}`}
                        >
                          <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                          Edit
                        </Button>
                      )}
                      {onPublishCourse && status.kind !== 'published' && (
                        <Button
                          size="compact"
                          variant="quiet"
                          onClick={() => onPublishCourse(course)}
                          data-testid={`space-card-publish-${course.id}`}
                        >
                          <Globe size={13} strokeWidth={2} aria-hidden="true" />
                          Publish
                        </Button>
                      )}
                    </div>
                  )}
                </article>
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
