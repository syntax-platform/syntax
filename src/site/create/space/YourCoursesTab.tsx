// Your Courses inside Syntax Create: the courses as cards, and what stands beside the tabs while they show.
import { memo, useMemo } from 'react'
import { Clock, ExternalLink, Globe, Lock } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import { isIdle, useIdleClock } from '../../ai/presence'
import type { AiConnection } from '../../ai/types'
import { CourseCover } from '../../components/CourseCover'
import { Key } from '../../ui/key'
import { Arrive } from '../../ui/loading'
import { SearchBox } from '../../ui/searchBox'
import { StateBlock } from '../../ui/state'
import { coverOfMade, type MadeCourse } from './createClient'
import { aiHrefForName, courseStatusOf, formatChanged } from './spaceHelpers'

/** Two rows of courses, empty, at their real size. */
const GRID_SHAPE = <div className="sx-space-grid">{Array.from({ length: 4 }, (_, i) => <i key={i} className="sx-shape sx-space-shape-card" />)}</div>

const CourseCard = memo(function CourseCard({ course, onOpen }: { course: MadeCourse; onOpen: (course: MadeCourse) => void }) {
  const cover = coverOfMade(course)
  const status = courseStatusOf(course)
  return (
    <li>
      <button
        type="button"
        className="sx-space-card"
        data-testid={`space-course-card-${course.id}`}
        onClick={() => onOpen(course)}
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
    </li>
  )
})

export function YourCoursesTab({
  courses,
  query,
  onQuery,
  loading,
  error,
  connected,
  isConnecting,
  isOffline,
  isSignedOut,
  onOpen,
  onGoConnect,
  onRetry,
  onSignIn,
}: {
  courses: MadeCourse[]
  /** What is typed in the search beside the tabs. */
  query: string
  onQuery: (next: string) => void
  loading: boolean
  error: string | null
  connected: AiConnection[]
  isConnecting: boolean
  isOffline: boolean
  isSignedOut: boolean
  /** The same function every time, so a card is drawn again only when its own course changes. */
  onOpen: (course: MadeCourse) => void
  onGoConnect: () => void
  onRetry: () => void
  onSignIn: () => void
}) {
  const primaryAi = connected[0] ?? null
  const primaryName = primaryAi?.name ?? 'Claude'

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
      <h1 className="sx-sr-only">Your Courses</h1>
      <Arrive
        state={courses.length > 0 ? 'here' : loading ? 'coming' : error ? 'failed' : isConnecting ? 'coming' : 'here'}
        label="Loading Your Courses"
        shape={GRID_SHAPE}
        problem={{ title: isOffline ? 'You Are Offline' : 'Your Courses Could Not Be Loaded', description: error ?? undefined }}
        onTryAgain={onRetry}
      >{courses.length === 0 ? (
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
          primaryAction={{ label: 'Clear Search', onClick: () => onQuery('') }}
        />
      ) : (
        <ul className="sx-space-grid" data-testid="space-course-grid">
          {filtered.map(course => <CourseCard key={course.id} course={course} onOpen={onOpen} />)}
        </ul>
      )}</Arrive>
    </div>
  )
}

/** With fewer courses than this they are all in sight, and a search would only be in the way. */
const SEARCH_FROM = 7

/** Beside the tabs while Your Courses shows: the search once there are many, and the way to the AI that makes them. */
export function CoursesTools({ courses, connected, query, onQuery, onConnect }: {
  courses: readonly MadeCourse[]
  connected: readonly AiConnection[]
  query: string
  onQuery: (next: string) => void
  /** Given once it is known that no AI is connected: without one no course can be made. */
  onConnect?: () => void
}) {
  // With nothing made yet, the empty page itself leads to the AI.
  const ai = courses.length > 0 ? connected[0] : null
  return (
    <>
      {courses.length >= SEARCH_FROM && <SearchBox className="sx-space-search" value={query} onChange={onQuery} label="Find a Course" testId="space-course-search" />}
      {ai && (
        <Key tone="quiet" size="small" width="words" href={aiHrefForName(ai.name)} target="_blank" rel="noreferrer" data-testid="space-open-primary-ai">
          Open {ai.name}
          <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
        </Key>
      )}
      {onConnect && courses.length > 0 && <Key size="small" width="words" data-testid="space-connect-ai" onClick={onConnect}>Connect an AI</Key>}
    </>
  )
}

/**
 * One quiet line beside Create's tabs: whether an AI is with Syntax right now, and nothing else. It never says
 * an AI is working or stopped (owner, 2026-12-21): the pages it changes light up softly instead (CourseDetailView).
 */
export function StatusLine({
  connected,
  isOffline,
}: {
  connected: readonly AiConnection[]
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
