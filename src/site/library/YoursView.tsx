import { CoverGrid, Section } from '../ui/page'
import { useMedia } from '../ui/useMedia'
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
  const { shown, recent, bundle, groups, lastPlayedId } = arranged
  const columns = useCoverColumns()
  // Primary sections (Just Made and Continue) draw covers large for one row; more than that join below at the usual
  // size. A phone swipes along one row of large covers.
  const largeRow = columns === 2 ? Infinity : columns / 2
  const items = (lessons: readonly YourLesson[], large = false) =>
    lessons.map((lesson, index) => (
      <LibraryItem
        key={lesson.course.id}
        lesson={lesson}
        large={large && index < largeRow}
        lastPlayed={lesson.course.id === lastPlayedId}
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
  if (groups.length > 0) {
    return (
      <div className="sx-library-groups" data-testid="library-installed-list">
        {groups.map(group => {
          const hero = group.state === 'just-made' || group.state === 'in-progress'
          return (
            <Section className="sx-library-panel" key={group.state} title={group.title} testId={`library-group-${group.state}`}>
              {hero ? (
                <CoverGrid className="sx-library-grid sx-library-continue">{items(group.lessons, true)}</CoverGrid>
              ) : (
                <CoverGrid className="sx-library-grid">{items(group.lessons)}</CoverGrid>
              )}
            </Section>
          )
        })}
      </div>
    )
  }
  if (recent.length === 0) return covers(shown, 'library-installed-list')
  return (
    <>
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
