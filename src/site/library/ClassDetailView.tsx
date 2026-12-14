import { useMemo, type CSSProperties } from 'react'
import { ArrowLeft, BadgeCheck, Check, Eye, EyeOff, FileText, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { CourseTile } from '../ui/card'
import { Key } from '../ui/key'
import type { CourseArtKind, CourseCoverHue } from './libraryModel'
import type { ClassDoc, CourseCard, School, Shelf } from './shelf/model'
import { dayWords, standingOf, workOf, type Facts, type WorkView } from './shelf/rules'
import { SchoolCrest } from './shelf/schoolCatalog'
import type { ShelfCourse } from './shelfData'

export interface ClassDetailViewProps {
  doc: ClassDoc
  school: School | null
  shelf: Shelf
  facts: Facts
  courses: ReadonlyMap<string, ShelfCourse>
  cardOf: (ref: string) => CourseCard | undefined
  hideFinished: boolean
  onToggleHideFinished: () => void
  onBack: () => void
  onOpenCourse: (courseId: string, fallbackCard?: CourseCard) => void
  onToggleAssignmentDone: (classId: string, workId: string, currentlyDone: boolean) => void
  onWhoMadeThis: () => void
}

const VALID_ARTS = new Set<string>([
  'slope', 'path', 'wave', 'dice', 'dots', 'gate', 'bars', 'tree',
  'orbit', 'angle', 'arc', 'sort', 'pen', 'formula', 'letter',
])

function safeArt(picture: string | undefined): CourseArtKind {
  return (picture && VALID_ARTS.has(picture) ? picture : 'letter') as CourseArtKind
}

function dueBadgeText(view: WorkView, today: string): string | null {
  if (!view.due) return null
  if (view.due.kind === 'late') return `Was Due ${dayWords(view.due.day, today)}`
  return `Due ${dayWords(view.due.day, today)}`
}

/**
 * Opened Class view: organized cleanly by topic, where every course opens from its raised 3D
 * CourseTile (never from a collector card) and assignments have tactile 3D Done buttons.
 */
export function ClassDetailView({
  doc,
  school,
  shelf,
  facts,
  courses,
  cardOf,
  hideFinished,
  onToggleHideFinished,
  onBack,
  onOpenCourse,
  onToggleAssignmentDone,
  onWhoMadeThis,
}: ClassDetailViewProps) {
  const hue = doc.colour ?? school?.colour ?? 'blue'
  const pair = COURSE_HUE_LINE_COLORS[hue]
  const standing = standingOf(doc, school ?? undefined, facts)

  const allWork = useMemo(() => workOf(doc, shelf, facts), [doc, shelf, facts])

  const finishedCount = useMemo(
    () => allWork.filter(item => item.state === 'done').length,
    [allWork],
  )

  const topicGroups = useMemo(() => {
    const groups: { id: string; name: string; items: WorkView[] }[] = []
    const byTopic = new Map<string, WorkView[]>()
    for (const item of allWork) {
      if (hideFinished && item.state === 'done') continue
      const key = item.work.topic || '_other'
      const list = byTopic.get(key) ?? []
      list.push(item)
      byTopic.set(key, list)
    }

    for (const topic of doc.topics) {
      const items = byTopic.get(topic.id) ?? []
      if (items.length > 0) {
        groups.push({ id: topic.id, name: topic.name, items })
      }
    }
    const extra = byTopic.get('_other') ?? []
    if (extra.length > 0) {
      groups.push({ id: '_other', name: 'Added by You', items: extra })
    }
    return groups
  }, [allWork, doc.topics, hideFinished])

  return (
    <div
      className="sx-class-detail"
      data-testid={`class-detail-${doc.id}`}
      style={
        {
          '--cd-l': pair.light,
          '--cd-d': pair.dark,
        } as CSSProperties
      }
    >
      <div className="sx-class-detail-nav">
        <Key
          size="small"
          width="words"
          tone="quiet"
          data-testid="class-detail-back"
          onClick={onBack}
        >
          <ArrowLeft size={16} strokeWidth={2.3} aria-hidden="true" />
          <span>Classes</span>
        </Key>

        <div className="sx-class-detail-nav-right">
          {finishedCount > 0 && (
            <button
              type="button"
              className={`sx-lib-3d-tab is-compact${hideFinished ? ' is-active' : ''}`}
              aria-pressed={hideFinished}
              data-testid="class-detail-hide-finished"
              onClick={onToggleHideFinished}
            >
              <span className="sx-lib-3d-tab-face">
                {hideFinished ? (
                  <Eye size={15} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <EyeOff size={15} strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>{hideFinished ? 'Show Finished' : 'Hide Finished'}</span>
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="sx-class-hero">
        <div className="sx-class-hero-top">
          {school && (
            <span className="sx-class-hero-school">
              <SchoolCrest mark={school.mark} size={16} />
              <span>{school.name}</span>
            </span>
          )}
          <button
            type="button"
            className="sx-class-hero-standing"
            onClick={onWhoMadeThis}
            data-testid="class-detail-who-made-this"
          >
            {standing.kind === 'official' ? (
              <>
                <BadgeCheck size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>Official · {standing.by}</span>
              </>
            ) : (
              <>
                <Users size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  Community{standing.kind === 'community' && standing.maker ? ` · ${standing.maker}` : ''}
                </span>
              </>
            )}
          </button>
        </div>

        <h2 className="sx-class-hero-title">{doc.name}</h2>
        <p className="sx-class-hero-meta">
          {doc.teacher ? `${doc.teacher} · ` : ''}
          {doc.subject}
          {doc.grades.length > 0 ? ` · Grade ${doc.grades.join(', ')}` : ''}
        </p>
      </div>

      {topicGroups.length === 0 ? (
        <div className="sx-lib-empty-panel" data-testid="class-detail-empty">
          <h3>{hideFinished && finishedCount > 0 ? 'All Caught Up' : 'Nothing Here Yet'}</h3>
          <p>
            {hideFinished && finishedCount > 0
              ? 'Every visible item in this class is finished.'
              : 'Work for this class will appear here when added.'}
          </p>
          {hideFinished && finishedCount > 0 && (
            <div className="sx-lib-empty-actions">
              <Key size="small" width="words" tone="quiet" onClick={onToggleHideFinished}>
                Show Finished
              </Key>
            </div>
          )}
        </div>
      ) : (
        <div className="sx-class-topics">
          {topicGroups.map(group => {
            const courseItems = group.items.filter(item => item.work.kind === 'course')
            const assignmentItems = group.items.filter(item => item.work.kind === 'assignment')

            return (
              <section key={group.id} className="sx-class-topic">
                <h3 className="sx-class-topic-heading">{group.name}</h3>

                {courseItems.length > 0 && (
                  <ul className="sx-lib-tile-grid" role="list" aria-label={`${group.name} Courses`}>
                    {courseItems.map(item => {
                      const card = item.work.ref ? cardOf(item.work.ref) : undefined
                      const id = item.courseId ?? item.work.id
                      const known = item.courseId ? courses.get(item.courseId) : undefined
                      const title = known?.name ?? card?.name ?? item.work.title ?? 'Course'
                      const due = dueBadgeText(item, facts.today)
                      const finished = known?.finished ?? 0
                      const total = known?.lessons ?? card?.lessons ?? 4
                      const line =
                        due ??
                        (total > 0 && finished >= total
                          ? 'Finished'
                          : finished > 0
                            ? `${finished} of ${total} Lessons`
                            : `${total} ${total === 1 ? 'Lesson' : 'Lessons'}`)

                      return (
                        <li key={item.work.id} className="sx-lib-tile-item">
                          <CourseTile
                            course={{
                              id,
                              name: title,
                              hue: (known?.hue ?? card?.colour ?? hue) as CourseCoverHue,
                              art: known?.art ?? safeArt(card?.picture),
                              completedLessons: finished,
                              totalLessons: total,
                              hasOpenedLesson: Boolean(known?.opened),
                            }}
                            href={`#/course/${encodeURIComponent(id)}`}
                            line={line}
                            ariaLabel={`${title}. ${line}.`}
                            testId={`class-course-tile-${id}`}
                            onOpen={() => onOpenCourse(id, card)}
                          />
                        </li>
                      )
                    })}
                  </ul>
                )}

                {assignmentItems.length > 0 && (
                  <ul className="sx-class-assignments" role="list" aria-label={`${group.name} Assignments`}>
                    {assignmentItems.map(item => {
                      const done = item.state === 'done'
                      const due = dueBadgeText(item, facts.today)
                      return (
                        <li key={item.work.id} className={`sx-assign-tile${done ? ' is-done' : ''}`}>
                          <span className="sx-assign-icon" aria-hidden="true">
                            <FileText size={18} strokeWidth={2.1} />
                          </span>
                          <div className="sx-assign-copy">
                            <span className="sx-assign-title">{item.work.title ?? 'Assignment'}</span>
                            <span className="sx-assign-meta">
                              {done ? 'Done' : due ?? 'Assignment'}
                              {item.work.text ? ` · ${item.work.text}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={`sx-key-tool sx-assign-tick${done ? ' is-done' : ''}`}
                            aria-pressed={done}
                            aria-label={
                              done
                                ? `Mark ${item.work.title ?? 'Assignment'} Not Done`
                                : `Mark ${item.work.title ?? 'Assignment'} Done`
                            }
                            data-testid={`assignment-tick-${item.work.id}`}
                            onClick={() => onToggleAssignmentDone(doc.id, item.work.id, done)}
                          >
                            <span>
                              <Check size={16} strokeWidth={2.8} aria-hidden="true" />
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
