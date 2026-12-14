import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Award, MoreHorizontal, Pencil, Pin, Plus, Trash2 } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { CourseTile } from '../courses/CourseTile'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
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
 * The School Tab (EXPERIENCE.md section 5.1, reshaped by the owner on 12-13):
 * - Sticky top bar with the school's mark and name, Add a Class and Accolades (both 3D).
 * - One shelf per class, pinned first, then in the order added: the class, its teacher, and its
 *   courses as 3D tiles. No pockets and no carousels; the cards live only in Accolades.
 * - Past Classes is the last shelf.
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
  const [editingClass, setEditingClass] = useState<DemoClass | null>(null)

  const schoolPair = COURSE_HUE_LINE_COLORS[school.colour]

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
      {/* Sticky top school bar */}
      <header className="sx-school-bar" data-testid="school-sticky-bar">
        <div className="sx-school-identity">
          <SchoolCrest school={school} size={36} />
          <h1 className="sx-school-title">{school.name}</h1>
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
            {/* On a phone the plus alone, so the school's name has the room. */}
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

      <div className="sx-shelves">
        {orderedClasses.map(cls => (
          <ClassShelf
            key={cls.id}
            cls={cls}
            pinned={student.pinnedClassIds.includes(cls.id)}
            coursesById={coursesById}
            onOpenClass={() => onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(cls.id)}`)}
            onOpenCourse={course => {
              logInfo('course', 'course.opened', `Opened course "${course.name}" from ${cls.name}.`, {
                courseId: course.id,
                classId: cls.id,
                source: 'school',
              })
              onNavigate(`/course/${encodeURIComponent(course.id)}`)
            }}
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

        {orderedClasses.length === 0 && (
          <div className="sx-school-empty" data-testid="school-empty">
            <h2>No Classes Yet</h2>
            <p>Add a class and its courses appear here.</p>
          </div>
        )}

        {pastClasses.length > 0 && (
          <section className="sx-shelf" aria-label="Past Classes" data-testid="school-past-classes">
            <h2 className="sx-shelf-title">Past Classes</h2>
            <div className="sx-shelf-grid">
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
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={32} />
                    <span className="sx-past-class-copy">
                      <span className="sx-past-class-name">{cls.name}</span>
                      <span className="sx-past-class-meta">
                        {teacher.name} · {cls.noLongerUsed ? 'No Longer Used' : cls.pastTerm ?? 'Last Year'}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </div>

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

/** One class as a shelf: its name and teacher, a way in, its menu, and its courses as tiles. */
function ClassShelf({
  cls,
  pinned,
  coursesById,
  onOpenClass,
  onOpenCourse,
  onPinToggle,
  onEdit,
  onLeave,
}: {
  cls: DemoClass
  pinned: boolean
  coursesById: ReadonlyMap<string, SiteCourse>
  onOpenClass: () => void
  onOpenCourse: (course: SiteCourse) => void
  onPinToggle: () => void
  onEdit: () => void
  onLeave: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const teacher = getDemoTeacher(cls.teacherId)
  const pair = COURSE_HUE_LINE_COLORS[cls.colour]
  const courses = allCourseIdsOfClass(cls)
    .map(id => coursesById.get(id))
    .filter((course): course is SiteCourse => course !== undefined)

  return (
    <section
      className="sx-shelf sx-school-class"
      aria-label={cls.name}
      data-testid={`class-shelf-${cls.id}`}
      data-pinned={pinned || undefined}
      style={{ '--cls-light': pair.light, '--cls-dark': pair.dark } as CSSProperties}
    >
      <div className="sx-school-class-head">
        <span className="sx-class-swatch" aria-hidden="true" />
        <div className="sx-school-class-copy">
          <h2 className="sx-shelf-title">
            {cls.name}
            {pinned && (
              <Pin size={14} strokeWidth={2.4} className="sx-school-class-pin" aria-label="Pinned" />
            )}
          </h2>
          <span className="sx-school-class-teacher">
            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} />
            {teacher.name}
          </span>
        </div>
        <Key size="small" width="words" tone="quiet" data-testid={`open-class-${cls.id}`} onClick={onOpenClass}>
          Open Class
          <ArrowRight size={15} strokeWidth={2.3} aria-hidden="true" />
        </Key>
        <div className="sx-class-more-wrap">
        <button
          ref={dotsRef}
          type="button"
          className="sx-key-tool"
          aria-label={`More for ${cls.name}`}
          aria-expanded={menuOpen}
          data-testid={`class-more-${cls.id}`}
          onClick={() => setMenuOpen(open => !open)}
        >
          <span>
            <MoreHorizontal size={17} strokeWidth={2.3} aria-hidden="true" />
          </span>
        </button>
        {menuOpen && (
          <MenuPanel
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            anchorRef={dotsRef}
            ariaLabel={`Actions for ${cls.name}`}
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
      </div>

      {courses.length > 0 ? (
        <div className="sx-shelf-grid">
          {courses.map(course => (
            <CourseTile
              key={course.id}
              id={course.id}
              name={course.name}
              hue={course.cover.hue}
              done={finishedLessonCount(course)}
              total={course.lessons.length}
              testId="school-course-card"
              onOpen={() => onOpenCourse(course)}
            />
          ))}
        </div>
      ) : (
        <p className="sx-school-class-empty">No courses in this class yet.</p>
      )}
    </section>
  )
}
