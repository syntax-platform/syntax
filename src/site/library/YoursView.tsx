import { useState } from 'react'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Key } from '../ui/key'
import { CoverGrid, Section } from '../ui/page'
import { CapsuleControl } from '../ui/tabs'
import { getCourseState } from './libraryModel'
import { LibraryItem, type LibraryItemActions } from './LibraryItem'
import type { arrangeYours, YourLesson } from './yours'

type QuickFilter = 'all' | 'in-progress' | 'finished'

export function YoursView({
  arranged,
  justAddedId,
  isOffline,
  actions,
}: {
  arranged: ReturnType<typeof arrangeYours>
  justAddedId: string | null
  isOffline: boolean
  actions: LibraryItemActions
}) {
  const { shown, bundle } = arranged
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all')

  if (bundle) {
    return (
      <Section
        title={bundle.name}
        control={<span className="sx-library-maker">By {bundle.maker}</span>}
        testId="library-bundle"
      >
        <CoverGrid className="sx-library-grid" data-testid="library-installed-list">
          {shown.map(lesson => (
            <LibraryItem
              key={lesson.course.id}
              lesson={lesson}
              isOffline={isOffline}
              justAdded={lesson.course.id === justAddedId}
              actions={actions}
            />
          ))}
        </CoverGrid>
      </Section>
    )
  }

  // "Just Made" is always first: the newest course you made (unstarted or recently created).
  const justMade = shown.find(lesson => lesson.origin === 'you' && getCourseState(lesson.course) !== 'finished') ?? null
  const rest = justMade ? shown.filter(lesson => lesson.course.id !== justMade.course.id) : shown

  // Most recently opened in-progress course gets the "Last Played" pill.
  const lastPlayedId =
    rest
      .filter(lesson => getCourseState(lesson.course) === 'in-progress')
      .sort((a, b) => (b.course.lastOpenedAt ?? 0) - (a.course.lastOpenedAt ?? 0))[0]?.course.id ?? null

  const inProgressCount = rest.filter(l => getCourseState(l.course) === 'in-progress').length
  const finishedCount = rest.filter(l => getCourseState(l.course) === 'finished').length

  const visible = rest.filter(lesson => {
    if (quickFilter === 'in-progress') return getCourseState(lesson.course) === 'in-progress'
    if (quickFilter === 'finished') return getCourseState(lesson.course) === 'finished'
    return true
  })

  function badgeFor(lesson: YourLesson): string | undefined {
    const state = getCourseState(lesson.course)
    if (lesson.course.id === lastPlayedId) return 'Last Played'
    if (state === 'not-started') {
      const ageDays = (Date.now() - lesson.course.addedAt) / 86_400_000
      return ageDays <= 2 ? 'New' : 'Added'
    }
    return undefined
  }

  const filterOptions = [
    { value: 'all' as const, label: 'All', count: rest.length },
    ...(inProgressCount > 0 ? [{ value: 'in-progress' as const, label: 'In Progress', count: inProgressCount }] : []),
    ...(finishedCount > 0 ? [{ value: 'finished' as const, label: 'Finished', count: finishedCount }] : []),
  ]

  return (
    <div className="sx-library-v2" data-testid="library-installed-list">
      {justMade && (
        <Section className="sx-library-panel" title="Just Made" testId="library-just-made">
          <div className="sx-library-jm-card">
            <div className="sx-library-jm-cover">
              <LessonPicture lesson={justMade.course} size="large" className="sx-library-jm-picture" />
            </div>
            <div className="sx-library-jm-body">
              <h3 className="sx-library-jm-title">{justMade.course.name}</h3>
              <p className="sx-library-jm-meta">
                {justMade.course.totalLessons} {justMade.course.totalLessons === 1 ? 'lesson' : 'lessons'}
              </p>
              <div className="sx-library-jm-actions">
                <Key size="small" width="words" onClick={() => actions.onOpen(justMade)}>
                  Play
                </Key>
                <Key size="small" tone="quiet" width="words" onClick={() => actions.onChange(justMade)}>
                  Edit
                </Key>
              </div>
            </div>
          </div>
        </Section>
      )}

      {filterOptions.length > 1 && (
        <div className="sx-library-filter-strip">
          <CapsuleControl
            choices={filterOptions}
            value={quickFilter}
            onChange={setQuickFilter}
            ariaLabel="Filter Library"
          />
        </div>
      )}

      <CoverGrid className="sx-library-grid sx-library-grid-4">
        {visible.map(lesson => (
          <LibraryItem
            key={lesson.course.id}
            lesson={lesson}
            statusBadge={badgeFor(lesson)}
            isOffline={isOffline}
            justAdded={lesson.course.id === justAddedId}
            actions={actions}
          />
        ))}
      </CoverGrid>
    </div>
  )
}
