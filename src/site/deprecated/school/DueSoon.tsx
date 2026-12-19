import { Row, RowList, Section } from '../../ui/page'
import type { DemoClass } from '../../student/demoData'
import { dueSoon, workPath, type CoursesById } from './classWork'

const DUE_ROWS = 4

/** Beside a class: what is due soonest in any of your classes, so nothing is missed while you are in one. */
export function DueSoon({ classes, coursesById, onNavigate }: {
  classes: readonly DemoClass[]
  coursesById: CoursesById
  onNavigate: (path: string) => void
}) {
  const due = dueSoon(classes, coursesById).slice(0, DUE_ROWS)
  return (
    <Section title="Due Soon" size="small" className="sx-class-due" testId="class-due-soon">
      {due.length === 0 ? (
        <p className="sx-class-help">Nothing is due this week.</p>
      ) : (
        <RowList>
          {due.map(item => {
            const path = workPath(item.course.id, item.lessonId, item.course)
            return (
              <Row
                key={`${item.cls.id}-${item.id}`}
                title={item.course.name}
                meta={`${item.cls.name}, ${item.due}`}
                href={`#${path}`}
                onPress={() => onNavigate(path)}
              />
            )
          })}
        </RowList>
      )}
    </Section>
  )
}
