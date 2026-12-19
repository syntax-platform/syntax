import { RowList, Section } from '../../ui/page'
import { StateBlock } from '../../ui/state'
import { sortWork, type Classwork, type WorkItem, type WorkOrder } from './classWork'
import { Folder } from './Folder'
import { LessonRow } from './LessonRow'

export interface ClassworkViewProps {
  work: Classwork
  order: WorkOrder
  onNavigate: (path: string) => void
}

/** Everything the teacher has set, by topic as the teacher arranged it, with finished and old work folded away. */
export function ClassworkView({ work, order, onNavigate }: ClassworkViewProps) {
  const open = work.topics.flatMap(topic => topic.items)
  const sorted = order === 'topic' ? open : sortWork(open, order)
  const nextId = sorted[0]?.id

  const row = (item: WorkItem, prefix = 'class-course') => (
    <LessonRow
      key={item.id}
      courseId={item.course.id}
      lessonId={item.lessonId}
      course={item.course}
      meta={item.state === 'done' ? null : (item.due ?? item.posted)}
      hue={item.cls.colour}
      next={item.id === nextId}
      testId={`${prefix}-${item.course.id}`}
      onNavigate={onNavigate}
    />
  )

  return (
    <div className="sx-classwork" data-testid="class-classwork">
      {open.length === 0 ? (
        <StateBlock
          compact
          title={work.finished.length > 0 ? 'All Done' : 'No Classwork Yet'}
          description={work.finished.length > 0 ? 'New work shows up here when your teacher sets it.' : 'Work your teacher sets shows up here.'}
          testId="classwork-empty"
        />
      ) : order === 'topic' ? (
        work.topics.map(topic => (
          <Section key={topic.id} title={topic.title} testId={`cw-topic-${topic.id}`}>
            <RowList>{topic.items.map(item => row(item))}</RowList>
          </Section>
        ))
      ) : (
        <RowList data-testid="classwork-sorted-list">{sorted.map(item => row(item))}</RowList>
      )}

      <div>
        {work.finished.length > 0 && (
          <Folder title="Finished" testId="classwork-finished">
            <RowList>{work.finished.map(item => row(item))}</RowList>
          </Folder>
        )}
        {work.archived.length > 0 && (
          <Folder title="Archived" testId="classwork-archive">
            <RowList>{work.archived.map(item => row(item, 'archived-course'))}</RowList>
          </Folder>
        )}
      </div>
    </div>
  )
}
