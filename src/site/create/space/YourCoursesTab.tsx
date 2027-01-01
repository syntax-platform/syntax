// Your Courses inside Syntax Create: the course changed last, the others under it, and what stands beside the tabs while they show.
import { memo, useMemo, useState } from 'react'
import { CircleCheck, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { AiMark } from '../../ai/AiMark'
import { isIdle, useIdleClock } from '../../ai/presence'
import type { AiConnection } from '../../ai/types'
import { CourseBanner } from '../../courseRow/CourseBanner'
import { CourseFace } from '../../courseRow/CourseFace'
import { SelectAction, SelectBar } from '../../courseRow/SelectBar'
import { SelectMark } from '../../courseRow/SelectMark'
import { useSelecting } from '../../courseRow/useSelecting'
import { Key } from '../../ui/key'
import { Arrive } from '../../ui/loading'
import { SearchBox } from '../../ui/searchBox'
import { StateBlock } from '../../ui/state'
import { coverOfMade, isInLibrary, type MadeCourse } from './createClient'
import '../madeList.css'
import { DeleteCourses } from './DeleteCourses'
import { aiHrefForName, courseStatusOf, formatChanged } from './spaceHelpers'

/** With fewer courses than this they are all in sight, and a search would only be in the way. */
const SEARCH_FROM = 7

const LIST_SHAPE = <ul className="sx-made-list">{Array.from({ length: 6 }, (_, i) => <li key={i}><i className="sx-shape sx-made-shape" /></li>)}</ul>

/** Only what somebody else can see is worth a word: a course nobody else sees is the usual one. */
const standing = (course: MadeCourse) => {
  const { kind, label } = courseStatusOf(course)
  return kind === 'private' ? null : label
}

const MadeRow = memo(function MadeRow({ course, selecting, picked, onOpen, onSelect }: { course: MadeCourse; selecting: boolean; picked: boolean; onOpen: (course: MadeCourse) => void; onSelect: (id: string, through: boolean) => void }) {
  const cover = coverOfMade(course)
  return (
    <li className="sx-crow" data-picked={picked || undefined}>
      <button type="button" className="sx-crow-press" aria-pressed={selecting ? picked : undefined} data-testid={`space-course-card-${course.id}`} onClick={event => (selecting ? onSelect(course.id, event.shiftKey) : onOpen(course))}>
        <CourseFace cover={{ id: course.id, name: course.name, hue: cover.hue, art: cover.art }} name={course.name} line={standing(course)} />
      </button>
      <SelectMark picked={picked} onToggle={through => onSelect(course.id, through)} testId={`space-select-${course.id}`} />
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
  onOpen,
  onGoConnect,
  onRetry,
  onDelete,
  onAddToLibrary,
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
  /** The same function every time, so a card is drawn again only when its own course changes. */
  onOpen: (course: MadeCourse) => void
  onGoConnect: () => void
  onRetry: () => void
  onDelete: (courses: MadeCourse[]) => void
  onAddToLibrary: (courses: MadeCourse[]) => void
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
  const ids = useMemo(() => filtered.map(course => course.id), [filtered])
  const selecting = useSelecting(ids)
  const [asking, setAsking] = useState(false)
  const chosen = filtered.filter(course => selecting.has(course.id))
  const missing = chosen.filter(course => !isInLibrary(course))
  const [latest] = courses
  const banner = latest && !query.trim() && !selecting.on ? latest : null
  const listed = banner ? filtered.slice(1) : filtered

  return (
    <div className="sx-space-courses" data-selecting={selecting.on || undefined} data-testid="space-your-courses">
      <h1 className="sx-sr-only">Your Courses</h1>
      <Arrive
        state={courses.length > 0 ? 'here' : loading ? 'coming' : error ? 'failed' : isConnecting ? 'coming' : 'here'}
        label="Loading Your Courses"
        shape={LIST_SHAPE}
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
        <>
          {banner && (
            <CourseBanner
              cover={{ ...coverOfMade(banner), id: banner.id, name: banner.name }}
              line={standing(banner) ?? formatChanged(banner.updatedAt)}
              testId="space-banner"
              openTestId={`space-course-card-${banner.id}`}
              onOpen={() => onOpen(banner)}
            >
              <Key tone="white" data-testid="space-banner-open" onClick={() => onOpen(banner)}>Open</Key>
            </CourseBanner>
          )}
          {(listed.length > 0 || !banner) && <header className="sx-made-head">
            <h2>{query.trim() ? 'Found' : banner ? 'Earlier' : 'All Courses'}</h2>
            {courses.length >= SEARCH_FROM && <SearchBox className="sx-made-search" value={query} onChange={onQuery} label="Search" testId="space-course-search" />}
            {!selecting.on && (
              <button type="button" className="sx-made-select" aria-label="Select Courses" data-testid="space-select" onClick={selecting.start}>
                <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </header>}
          <ul className="sx-made-list" role="list" data-testid="space-course-grid">
            {listed.map(course => <MadeRow key={course.id} course={course} selecting={selecting.on} picked={selecting.has(course.id)} onOpen={onOpen} onSelect={selecting.toggle} />)}
          </ul>
          <SelectBar selecting={selecting} total={filtered.length}>
            {missing.length > 0 && (
              <SelectAction icon={<Plus size={17} strokeWidth={2.2} aria-hidden="true" />} disabled={false} testId="select-add" onPress={() => { selecting.stop(); onAddToLibrary(missing) }}>Add to Library</SelectAction>
            )}
            <SelectAction icon={<Trash2 size={17} strokeWidth={2.1} aria-hidden="true" />} danger disabled={chosen.length === 0} testId="select-delete" onPress={() => setAsking(true)}>Delete</SelectAction>
          </SelectBar>
          <DeleteCourses courses={chosen} open={asking} onCancel={() => setAsking(false)} onDelete={() => { setAsking(false); selecting.stop(); onDelete(chosen) }} />
        </>
      )}</Arrive>
    </div>
  )
}

/** Beside the tabs while Your Courses shows: the way to the AI that makes them. */
export function CoursesTools({ courses, connected, onConnect }: {
  courses: readonly MadeCourse[]
  connected: readonly AiConnection[]
  /** Given once it is known that no AI is connected: without one no course can be made. */
  onConnect?: () => void
}) {
  // With nothing made yet, the empty page itself leads to the AI.
  const ai = courses.length > 0 ? connected[0] : null
  return (
    <>
      {ai && (
        <a className="sx-space-open-ai" href={aiHrefForName(ai.name)} target="_blank" rel="noreferrer" data-testid="space-open-primary-ai">
          Open {ai.name}
          <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
        </a>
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
