// Your Courses tab inside Syntax Create: calm status line, search when > 6 courses, and the course grid.
import { useMemo, useState } from 'react'
import { ExternalLink, Globe, Lock, Search } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import type { AiConnection, AiJob } from '../../ai/types'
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
  workingJob,
  stoppedJob,
  isConnecting,
  isOffline,
  isSignedOut,
  isDisconnected,
  onOpenCourse,
  onGoConnect,
  onGoAi,
  onRetry,
  onSignIn,
}: {
  courses: MadeCourse[]
  loading: boolean
  error: string | null
  connected: AiConnection[]
  workingJob: AiJob | null
  stoppedJob: AiJob | null
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  isDisconnected: boolean
  onOpenCourse: (id: string) => void
  onGoConnect: () => void
  onGoAi: () => void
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
            <StatusLine
              connected={connected}
              workingJob={workingJob}
              stoppedJob={stoppedJob}
              isConnecting={isConnecting}
              isOffline={isOffline}
              isDisconnected={isDisconnected}
              onOpenCourse={onOpenCourse}
              onGoConnect={onGoConnect}
              onGoAi={onGoAi}
            />
          </div>
          <p className="sx-space-lead">
            {courses.length === 0
              ? 'Courses you make with your AI appear here.'
              : `${courses.length} ${courses.length === 1 ? 'course' : 'courses'}. Open one to check its pages, edit words, or publish.`}
          </p>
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
                    <span className="sx-space-who" data-published={course.listed || undefined}>
                      {course.listed ? (
                        <Globe size={13} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Lock size={13} strokeWidth={2} aria-hidden="true" />
                      )}
                      {course.listed ? 'Published' : 'Only You'}
                    </span>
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

/** One calm line at the top of Your Courses: AI mark, status, live dot only while working, and the active course. */
function StatusLine({
  connected,
  workingJob,
  stoppedJob,
  isConnecting,
  isOffline,
  isDisconnected,
  onOpenCourse,
  onGoConnect,
  onGoAi,
}: {
  connected: AiConnection[]
  workingJob: AiJob | null
  stoppedJob: AiJob | null
  isConnecting: boolean
  isOffline: boolean
  isDisconnected: boolean
  onOpenCourse: (id: string) => void
  onGoConnect: () => void
  onGoAi: () => void
}) {
  if (isOffline) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">Offline · Showing courses saved on this device</span>
      </div>
    )
  }

  if (isConnecting) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">Connecting your AI...</span>
      </div>
    )
  }

  if (isDisconnected) {
    return (
      <div className="sx-space-status" data-tone="muted" data-testid="space-status-line" role="status">
        <span className="sx-space-status-text">No AI Connected · Everything you made stays here</span>
        <Button size="compact" variant="quiet" onClick={onGoConnect}>
          Connect an AI
        </Button>
      </div>
    )
  }

  const primary = connected[0]
  if (!primary) return null

  const activePlace = workingJob?.steps[0]?.place ?? null
  const stoppedPlace = stoppedJob?.steps[0]?.place ?? null
  const label =
    connected.length > 1
      ? `${connected.map(item => item.name).join(' and ')} Connected`
      : workingJob
        ? `${primary.name} Working`
        : `${primary.name} Connected`

  return (
    <div
      className="sx-space-status"
      data-working={Boolean(workingJob) || undefined}
      data-testid="space-status-line"
      role="status"
    >
      <AiMark name={workingJob?.aiName ?? primary.name} size={24} live={Boolean(workingJob)} />
      <span className="sx-space-status-label">{label}</span>
      {workingJob && activePlace && (
        <>
          <span className="sx-space-status-sep" aria-hidden="true">·</span>
          <button
            type="button"
            className="sx-space-status-link"
            data-testid="space-status-course"
            onClick={() => onOpenCourse(activePlace.courseId)}
          >
            {activePlace.courseName}
          </button>
        </>
      )}
      {!workingJob && stoppedJob && stoppedPlace && (
        <>
          <span className="sx-space-status-sep" aria-hidden="true">·</span>
          <button
            type="button"
            className="sx-space-status-link"
            data-testid="space-status-stopped"
            onClick={onGoAi}
          >
            Stopped partway in {stoppedPlace.courseName}
          </button>
        </>
      )}
    </div>
  )
}
