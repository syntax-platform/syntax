import { memo, type CSSProperties } from 'react'
import { CoverGrid, Section } from '../ui/page'
import { useMedia } from '../ui/useMedia'
import { LibraryItem, type LibraryItemActions } from './LibraryItem'
import { packShelves, type arrangeYours, type YourLesson } from './yours'

export const YoursView = memo(function YoursView({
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
  const items = (lessons: readonly YourLesson[]) =>
    lessons.map(lesson => (
      <LibraryItem
        key={lesson.course.id}
        lesson={lesson}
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
    // Every count library.css needs to size the covers so the whole Library fits the window; it does the sums.
    const { shelves, coverRows, widest } = packShelves(groups, columns)
    const fit = { '--library-columns': columns, '--library-shelves': shelves.length, '--library-rows': coverRows, '--library-widest': widest } as CSSProperties
    return (
      <div className="sx-library-groups" style={fit} data-testid="library-installed-list">
        {shelves.map(shelf => (
          <div className="sx-library-shelf" key={shelf[0]!.state}>
            {shelf.map(group => (
              <Section
                className="sx-library-panel"
                key={group.state}
                title={group.title}
                testId={`library-group-${group.state}`}
                style={{ '--library-covers': Math.min(group.lessons.length, columns) } as CSSProperties}
              >
                <CoverGrid className="sx-library-grid">{items(group.lessons)}</CoverGrid>
              </Section>
            ))}
          </div>
        ))}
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
})

/** How many covers a row of the Library holds at this width at most: the columns of library.css. */
function useCoverColumns(): number {
  const phone = useMedia('(max-width: 639px)')
  const wide = useMedia('(min-width: 1100px)')
  return phone ? 2 : wide ? 6 : 4
}
