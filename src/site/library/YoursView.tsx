import type { CSSProperties } from 'react'
import { CoverGrid, Section } from '../ui/page'
import { useMedia } from '../ui/useMedia'
import { MadeByYouRow } from '../create/space/trial/MadeByYouRow'
import { LibraryItem, type LibraryItemActions } from './LibraryItem'
import type { arrangeYours, YourLesson } from './yours'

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
  const { shown, recent, bundle, groups } = arranged
  const columns = useCoverColumns()
  // Continue's covers are large for one row; more of them than that join it at the usual size. A phone swipes along
  // one row of them, all large.
  const largeRow = columns === 2 ? Infinity : columns / 2
  const items = (lessons: readonly YourLesson[], large = false) =>
    lessons.map((lesson, index) => (
      <LibraryItem
        key={lesson.course.id}
        lesson={lesson}
        large={large && index < largeRow}
        isOffline={isOffline}
        justAdded={lesson.course.id === justAddedId}
        actions={actions}
      />
    ))
  const covers = (lessons: readonly YourLesson[], testId: string) => <CoverGrid className="sx-library-grid" data-testid={testId}>{items(lessons)}</CoverGrid>

  if (bundle) {
    return (
      <Section
        title={bundle.name}
        control={<span className="sx-library-maker">By {bundle.maker}</span>}
        testId="library-bundle"
      >
        {covers(shown, 'library-installed-list')}
      </Section>
    )
  }
  // Few enough to fit on one row of covers: every section on that one row, each with its quiet name, all the covers
  // one size. More than that, and each section has rows of its own, Continue first and large.
  if (groups.length > 0 && shown.length <= columns) {
    return (
      <>
      <div
        className="sx-library-together"
        // The row is filled edge to edge, but one, two or three covers are never stretched past a third of a row.
        style={{ '--library-columns': Math.max(shown.length, Math.ceil((columns * 2) / 3)), '--library-sets': groups.length } as CSSProperties}
        data-testid="library-installed-list"
      >
        {groups.map(group => (
          <Section className="sx-library-panel" key={group.state} title={group.title} testId={`library-group-${group.state}`}>
            <div className="sx-library-set">{items(group.lessons)}</div>
          </Section>
        ))}
      </div>
      <MadeByYouRow />
      </>
    )
  }
  if (groups.length > 0) {
    return (
      <div className="sx-library-groups" data-testid="library-installed-list">
        {groups.map(group => (
          <Section className="sx-library-panel" key={group.state} title={group.title} testId={`library-group-${group.state}`}>
            {group.state === 'in-progress' ? (
              <CoverGrid className="sx-library-grid sx-library-continue">{items(group.lessons, true)}</CoverGrid>
            ) : (
              <CoverGrid className="sx-library-grid">{items(group.lessons)}</CoverGrid>
            )}
          </Section>
        ))}
        <MadeByYouRow />
      </div>
    )
  }
  if (recent.length === 0) return <><MadeByYouRow />{covers(shown, 'library-installed-list')}</>
  return (
    <>
      <MadeByYouRow />
      <Section className="sx-library-panel" title="Recently Added" testId="library-recent">{covers(recent, 'library-recent-list')}</Section>
      <Section className="sx-library-panel" title="All Courses">{covers(shown, 'library-installed-list')}</Section>
    </>
  )
}

/** How many covers a row of the Library holds at this width: the columns of library.css. */
function useCoverColumns(): number {
  const phone = useMedia('(max-width: 639px)')
  const wide = useMedia('(min-width: 1100px)')
  return phone ? 2 : wide ? 6 : 4
}
