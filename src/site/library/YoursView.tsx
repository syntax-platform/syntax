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
  const { shown, recent, bundle } = arranged
  const covers = (lessons: readonly YourLesson[], testId: string) => (
    <CoverGrid data-testid={testId}>
      {lessons.map(lesson => (
        <LibraryItem
          key={lesson.course.id}
          lesson={lesson}
          isOffline={isOffline}
          justAdded={lesson.course.id === justAddedId}
          actions={actions}
        />
      ))}
    </CoverGrid>
  )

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
  if (recent.length === 0) return covers(shown, 'library-installed-list')
  return (
    <>
      <Section title="Recently Added" testId="library-recent">{covers(recent, 'library-recent-list')}</Section>
      <Section title="All Lessons">{covers(shown, 'library-installed-list')}</Section>
    </>
  )
}
