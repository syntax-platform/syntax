import { getDemoTeacher } from '../student/demoData'
import { CoverGrid, Section } from '../ui/page'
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
  const items = (lessons: readonly YourLesson[], large = false) =>
    lessons.map(lesson => (
      <LibraryItem
        key={lesson.course.id}
        lesson={lesson}
        large={large}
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
        control={<span className="sx-library-maker">By {getDemoTeacher(bundle.makerId).name}</span>}
        testId="library-bundle"
      >
        {covers(shown, 'library-installed-list')}
      </Section>
    )
  }
  if (groups.length > 0) {
    return (
      <div className="sx-library-groups" data-testid="library-installed-list">
        {groups.map(group => (
          <Section key={group.state} title={group.title} testId={`library-group-${group.state}`}>
            {group.state === 'in-progress' ? (
              <CoverGrid className="sx-library-grid sx-library-continue">{items(group.lessons, true)}</CoverGrid>
            ) : (
              <CoverGrid className="sx-library-grid">{items(group.lessons)}</CoverGrid>
            )}
          </Section>
        ))}
      </div>
    )
  }
  if (recent.length === 0) return covers(shown, 'library-installed-list')
  return (
    <>
      <Section title="Recently Added" testId="library-recent">{covers(recent, 'library-recent-list')}</Section>
      <Section title="All Courses">{covers(shown, 'library-installed-list')}</Section>
    </>
  )
}
