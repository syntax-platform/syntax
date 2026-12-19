import { CourseCover } from '../components/CourseCover'
import { Row, RowList, Section } from '../ui/page'
import { daysLeftWords, type HomeAssignment } from './homeSchool'
import type { HomeCourseItem } from './homeData'
import { lessonPath } from './useOpenLesson'

/** What your classes want next, soonest first, without the lesson that is already Next Up. The heading opens the school. */
export function HomeDue({
  rows,
  schoolPath,
  onNavigate,
  onOpenLesson,
}: {
  rows: readonly HomeAssignment[]
  schoolPath: string
  onNavigate: (path: string) => void
  onOpenLesson: (course: HomeCourseItem) => void
}) {
  return (
    <Section
      title="Due Soon"
      size="small"
      href={`#${schoolPath}`}
      onOpen={() => onNavigate(schoolPath)}
      testId="home-due-soon"
    >
      <RowList>
        {rows.map(row => {
          const days = row.dueDays ?? 0
          return (
            <Row
              key={row.key}
              icon={
                <span className="sx-home-due-cover">
                  <CourseCover course={row.course} showBadgeSlot={false} showProgressLine={false} />
                </span>
              }
              title={row.course.name}
              meta={row.cls.name}
              end={<span className="sx-home-due-when" data-soon={days <= 1 || undefined}>{daysLeftWords(days)}</span>}
              href={`#${lessonPath(row.course)}`}
              onPress={() => onOpenLesson(row.course)}
              testId={`home-due-row-${row.course.id}`}
            />
          )
        })}
      </RowList>
    </Section>
  )
}
