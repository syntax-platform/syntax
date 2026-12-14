import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Archive, Award, BadgeCheck, ChevronDown, MoreHorizontal, Pencil, Pin, Plus, Trash2, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { courseColorVars } from '../home/HomeDecor'
import { Key, PressFace, PressName } from '../ui/key'
import { MenuItem, MenuPanel } from '../ui/menu'
import {
  DEMO_SCHOOLS,
  allCourseIdsOfClass,
  getDemoSchool,
  getDemoTeacher,
  pastClassesForSchool,
  type DemoClass,
} from '../v3/demoData'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'
import {
  classHasPendingUpdate,
  getOrderedSchoolClasses,
  leaveClass,
  togglePinClass,
  useStudentState,
} from '../v3/studentStore'
import { AccoladesSheet } from './AccoladesSheet'
import { AddClassSheet } from './AddClassSheet'
import { EditClassSheet } from './EditClassSheet'
import './school.css'

export interface SchoolPageProps {
  schoolId: string
  showSema?: boolean
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}

/**
 * The School Tab: Google Classroom-inspired 3D class tiles showing class name,
 * class code, teacher portrait and name, and latest stream post. Clicking any
 * class tile opens it directly on its Stream. Past Classes sit tucked inside a
 * collapsible dropdown at the bottom.
 */
export function SchoolPage({ schoolId, showSema = true, onNavigate, onNotice }: SchoolPageProps) {
  const student = useStudentState()
  const { allKnown } = useSiteCourses()

  const school = getDemoSchool(schoolId) ?? DEMO_SCHOOLS[0]!
  const orderedClasses = useMemo(
    () => getOrderedSchoolClasses(student, school.id),
    [student, school.id],
  )
  const pastClasses = useMemo(() => pastClassesForSchool(school.id), [school.id])
  const coursesById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])

  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const [addClassOpen, setAddClassOpen] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<DemoClass | null>(null)

  const schoolPair = COURSE_HUE_LINE_COLORS[school.colour]
  const studentGrade = student.gradesBySchool[school.id]

  return (
    <div
      className="sx-school-page"
      data-testid="page-school"
      data-school-id={school.id}
      style={{
        ['--school-light' as string]: schoolPair.light,
        ['--school-dark' as string]: schoolPair.dark,
      }}
    >
      <header className="sx-school-bar" data-testid="school-sticky-bar">
        <div className="sx-school-identity">
          <SchoolCrest school={school} size={38} />
          <div className="sx-school-identity-copy">
            <h1 className="sx-school-title">{school.name}</h1>
            <p className="sx-school-subtitle">
              {studentGrade ? `${school.town} · ${studentGrade}` : school.town}
            </p>
          </div>
        </div>
        <div className="sx-school-bar-actions">
          <Key
            size="small"
            width="words"
            data-testid="school-add-class"
            aria-label="Add a Class"
            onClick={() => setAddClassOpen(true)}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span className="sx-school-add-words">Add a Class</span>
          </Key>
          <button
            type="button"
            className="sx-key-tool sx-school-accolades-btn"
            aria-label="Accolades"
            title="Accolades"
            data-testid="school-accolades"
            onClick={() => setAccoladesOpen(true)}
          >
            <span>
              <Award size={19} strokeWidth={2.1} aria-hidden="true" />
            </span>
          </button>
        </div>
      </header>

      {orderedClasses.length > 0 ? (
        <section className="sx-class-grid" aria-label={`${school.name} Classes`} data-testid="school-classes-grid">
          {orderedClasses.map(cls => (
            <SchoolClassTile
              key={cls.id}
              cls={cls}
              schoolId={school.id}
              pinned={student.pinnedClassIds.includes(cls.id)}
              hasUpdate={classHasPendingUpdate(student, cls)}
              coursesById={coursesById}
              onOpen={() => onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(cls.id)}`)}
              onPinToggle={() => {
                const wasPinned = student.pinnedClassIds.includes(cls.id)
                togglePinClass(cls.id)
                onNotice?.(wasPinned ? 'Unpinned class' : 'Pinned class to the front')
              }}
              onEdit={() => setEditingClass(cls)}
              onLeave={() => {
                leaveClass(cls.id)
                onNotice?.(`Left ${cls.name}`)
              }}
            />
          ))}
        </section>
      ) : (
        <div className="sx-school-empty" data-testid="school-empty">
          <h2>No Classes Yet</h2>
          <p>Add your classes to see your teachers, announcements, and assignments here.</p>
          <Key size="small" width="words" onClick={() => setAddClassOpen(true)}>
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            Add a Class
          </Key>
        </div>
      )}

      {pastClasses.length > 0 && (
        <section className="sx-past-section" aria-label="Past Classes" data-testid="school-past-classes">
          <button
            type="button"
            className="sx-key-choice sx-past-toggle"
            aria-expanded={pastOpen}
            data-testid="school-past-toggle"
            onClick={() => setPastOpen(open => !open)}
          >
            <Archive size={17} strokeWidth={2.1} aria-hidden="true" />
            <span className="sx-past-toggle-label">Past Classes</span>
            <span className="sx-past-toggle-count">{pastClasses.length}</span>
            <ChevronDown
              size={17}
              strokeWidth={2.2}
              className={`sx-past-chevron${pastOpen ? ' is-open' : ''}`}
              aria-hidden="true"
            />
          </button>

          {pastOpen && (
            <div className="sx-past-grid" data-testid="school-past-list">
              {pastClasses.map(cls => {
                const teacher = getDemoTeacher(cls.teacherId)
                const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                return (
                  <button
                    key={cls.id}
                    type="button"
                    className="sx-key-choice sx-past-class-row"
                    data-testid={`past-class-${cls.id}`}
                    style={{ '--cls-light': pair.light, '--cls-dark': pair.dark } as CSSProperties}
                    onClick={() => onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(cls.id)}`)}
                  >
                    <span className="sx-class-swatch" aria-hidden="true" />
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={34} />
                    <span className="sx-past-class-copy">
                      <span className="sx-past-class-name">
                        {cls.name}
                        <span className="sx-past-class-code">{cls.code}</span>
                      </span>
                      <span className="sx-past-class-meta">
                        {teacher.name} · {cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}

      <AccoladesSheet open={accoladesOpen} onClose={() => setAccoladesOpen(false)} />

      <AddClassSheet
        open={addClassOpen}
        initialSchoolId={school.id}
        showSema={showSema}
        onClose={() => setAddClassOpen(false)}
        onAdded={(addedSchoolId, count) => {
          if (addedSchoolId !== school.id) {
            onNavigate(`/school/${encodeURIComponent(addedSchoolId)}`)
          }
          if (count > 0) {
            onNotice?.(count === 1 ? 'Added 1 class' : `Added ${count} classes`)
          }
        }}
      />

      <EditClassSheet
        cls={editingClass}
        open={Boolean(editingClass)}
        onClose={() => setEditingClass(null)}
        onSaved={msg => onNotice?.(msg)}
      />
    </div>
  )
}

/**
 * Raised 3D Google Classroom-style class tile built on Home's PressFace material.
 * Shows class name, class code, teacher portrait overlapping the banner seam,
 * teacher name, and latest stream announcement.
 */
function SchoolClassTile({
  cls,
  schoolId,
  pinned,
  hasUpdate,
  coursesById,
  onOpen,
  onPinToggle,
  onEdit,
  onLeave,
}: {
  cls: DemoClass
  schoolId: string
  pinned: boolean
  hasUpdate: boolean
  coursesById: ReadonlyMap<string, SiteCourse>
  onOpen: () => void
  onPinToggle: () => void
  onEdit: () => void
  onLeave: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const teacher = getDemoTeacher(cls.teacherId)
  const latestPost = cls.stream[0] ?? null
  const classPath = `/school/${encodeURIComponent(schoolId)}/class/${encodeURIComponent(cls.id)}`

  const { totalLessons, completedLessons } = useMemo(() => {
    const ids = allCourseIdsOfClass(cls)
    let done = 0
    for (const id of ids) {
      const course = coursesById.get(id)
      if (course && course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length) {
        done += 1
      }
    }
    return { totalLessons: ids.length, completedLessons: done }
  }, [cls, coursesById])

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpen()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== ' ') return
    event.preventDefault()
    onOpen()
  }

  return (
    <article
      className="sx-cls-tile-wrap"
      data-testid={`class-tile-${cls.id}`}
      data-pinned={pinned || undefined}
      style={courseColorVars(cls.colour) as CSSProperties}
    >
      <PressFace
        href={`#${classPath}`}
        feel="ready"
        className="sx-cls-tile"
        aria-label={`${cls.name}, ${cls.code}, ${teacher.name}`}
        data-testid={`open-class-${cls.id}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        <div className="sx-cls-banner">
          <div className="sx-cls-banner-top">
            <span className="sx-cls-code">{cls.code}</span>
            <span
              className="sx-cls-standing"
              title={cls.standing === 'official' ? `Official · ${teacher.name}` : `Community · ${cls.creatorName ?? 'Student A'}`}
            >
              {cls.standing === 'official' ? (
                <BadgeCheck size={14} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <Users size={13} strokeWidth={2.3} aria-hidden="true" />
              )}
              <span>{cls.standing === 'official' ? 'Official' : 'Community'}</span>
            </span>
            {pinned && (
              <span className="sx-cls-pin-chip" aria-label="Pinned">
                <Pin size={12} strokeWidth={2.4} aria-hidden="true" />
              </span>
            )}
          </div>

          <h2 className="sx-cls-name">
            <PressName>{cls.name}</PressName>
          </h2>
          <span className="sx-cls-grade">{cls.grade}</span>
        </div>

        <span className="sx-cls-avatar-ring" aria-hidden="true">
          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={56} />
        </span>

        <div className="sx-cls-body">
          <div className="sx-cls-teacher-block">
            <span className="sx-cls-teacher-name">{teacher.name}</span>
            {cls.creatorName && cls.creatorName !== teacher.name && (
              <span className="sx-cls-creator-sub">Made by {cls.creatorName}</span>
            )}
          </div>

          {latestPost ? (
            <div className="sx-cls-stream-preview">
              <span className="sx-cls-stream-when">{latestPost.when}</span>
              <p className="sx-cls-stream-snippet">{latestPost.text}</p>
            </div>
          ) : (
            <p className="sx-cls-stream-empty">No announcements yet.</p>
          )}

          <div className="sx-cls-foot">
            <span className="sx-cls-progress-pill">
              {totalLessons === 0
                ? 'No Lessons Yet'
                : completedLessons === totalLessons
                  ? 'All Lessons Completed'
                  : completedLessons > 0
                    ? `${completedLessons} of ${totalLessons} Completed`
                    : `${totalLessons} ${totalLessons === 1 ? 'Lesson' : 'Lessons'}`}
            </span>
            {hasUpdate && (
              <span className="sx-cls-update-pill">
                <span className="sx-cls-update-dot" aria-hidden="true" />
                Updated
              </span>
            )}
          </div>
        </div>
      </PressFace>

      <div className="sx-cls-menu-host">
        <button
          ref={dotsRef}
          type="button"
          className="sx-cls-more-btn"
          aria-label={`More for ${cls.name}`}
          aria-expanded={menuOpen}
          data-testid={`class-more-${cls.id}`}
          onClick={event => {
            event.stopPropagation()
            setMenuOpen(open => !open)
          }}
        >
          <MoreHorizontal size={18} strokeWidth={2.3} aria-hidden="true" />
        </button>

        {menuOpen && (
          <MenuPanel
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            anchorRef={dotsRef}
            ariaLabel={`Actions for ${cls.name}`}
            align="end"
            testId={`class-menu-${cls.id}`}
          >
            <MenuItem
              icon={<Pin size={15} strokeWidth={2} />}
              testId={`class-pin-${cls.id}`}
              onSelect={() => {
                setMenuOpen(false)
                onPinToggle()
              }}
            >
              {pinned ? 'Unpin' : 'Pin to the Top'}
            </MenuItem>
            <MenuItem
              icon={<Pencil size={15} strokeWidth={2} />}
              testId={`class-edit-${cls.id}`}
              onSelect={() => {
                setMenuOpen(false)
                onEdit()
              }}
            >
              Edit This Class
            </MenuItem>
            <MenuItem
              icon={<Trash2 size={15} strokeWidth={2} />}
              testId={`class-leave-${cls.id}`}
              danger={true}
              onSelect={() => {
                setMenuOpen(false)
                onLeave()
              }}
            >
              Leave Class
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </article>
  )
}
