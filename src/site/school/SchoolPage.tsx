import { useMemo, useState } from 'react'
import { Award, ChevronDown, Plus } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { useSiteCourses } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { Key } from '../ui/key'
import {
  DEMO_SCHOOLS,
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
import { ClassPocket, OthersPocket } from './ClassPocket'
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
 * The School Tab (EXPERIENCE.md section 5.1, commit 21bd1886):
 * - Sticky top bar with school's mark and name, Add a Class (3D), Accolades icon (3D)
 * - Pinned classes first, remaining classes in added order (never reorder themselves)
 * - Sculpted class pockets with pixel collector card carousels + Others pocket last
 * - Closed Past Classes folder at bottom opening downward
 */
export function SchoolPage({ schoolId, showSema = true, onNavigate, onNotice }: SchoolPageProps) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const reduced = Boolean(useReducedMotion())
  const student = useStudentState()
  const { courses, allKnown } = useSiteCourses()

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
  const [pastOpen, setPastOpen] = useState(false)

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
          <span className="sx-school-crest-box" aria-hidden="true">
            <SchoolCrest mark={school.mark} size={24} />
          </span>
          <h1 className="sx-school-title">{school.name}</h1>
        </div>
        <div className="sx-school-bar-actions">
          <Key
            size="small"
            width="words"
            data-testid="school-add-class"
            onClick={() => setAddClassOpen(true)}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            Add a Class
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

      {/* Class pockets grid + Others pocket last */}
      <section className="sx-school-pockets-grid" aria-label="Your Classes">
        {orderedClasses.map(cls => (
          <ClassPocket
            key={cls.id}
            cls={cls}
            pinned={student.pinnedClassIds.includes(cls.id)}
            dark={dark}
            coursesById={coursesById}
            onOpen={c => onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(c.id)}`)}
            onPinToggle={id => {
              const wasPinned = student.pinnedClassIds.includes(id)
              togglePinClass(id)
              onNotice?.(wasPinned ? 'Unpinned class' : 'Pinned class to the front')
            }}
            onEdit={c => setEditingClass(c)}
            onLeave={c => {
              leaveClass(c.id)
              onNotice?.(`Left ${c.name}`)
            }}
            onSelectCard={() => setAccoladesOpen(true)}
          />
        ))}

        <OthersPocket
          courses={courses}
          dark={dark}
          onOpenOthers={() => onNavigate('/others')}
        />
      </section>

      {/* Closed Past Classes folder opening downward */}
      {pastClasses.length > 0 && (
        <section className="sx-past-folder" aria-label="Past Classes">
          <button
            type="button"
            className="sx-key-choice sx-past-folder-btn"
            aria-expanded={pastOpen}
            data-testid="school-past-classes-toggle"
            onClick={() => setPastOpen(o => !o)}
          >
            <span>Past Classes</span>
            <ChevronDown
              size={18}
              strokeWidth={2.2}
              aria-hidden="true"
              className={`sx-past-chevron${pastOpen ? ' is-open' : ''}`}
            />
          </button>

          <AnimatePresence initial={false}>
            {pastOpen && (
              <m.div
                className="sx-past-drawer"
                data-testid="school-past-classes-list"
                initial={reduced ? false : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {pastClasses.map(cls => {
                  const teacher = getDemoTeacher(cls.teacherId)
                  const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      className="sx-key-choice sx-past-class-row"
                      data-testid={`past-class-${cls.id}`}
                      style={{
                        ['--cls-light' as string]: pair.light,
                        ['--cls-dark' as string]: pair.dark,
                      }}
                      onClick={() =>
                        onNavigate(`/school/${encodeURIComponent(school.id)}/class/${encodeURIComponent(cls.id)}`)
                      }
                    >
                      <span className="sx-ob-class-swatch" aria-hidden="true" />
                      <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={32} />
                      <span className="sx-past-class-copy">
                        <span className="sx-past-class-name">{cls.name}</span>
                        <span className="sx-past-class-meta">{teacher.name}</span>
                      </span>
                      {cls.noLongerUsed ? (
                        <span className="sx-past-tag is-retired">No Longer Used</span>
                      ) : (
                        <span className="sx-past-tag">{cls.pastTerm ?? 'Last Year'}</span>
                      )}
                    </button>
                  )
                })}
              </m.div>
            )}
          </AnimatePresence>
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
