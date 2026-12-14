import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Archive, BadgeCheck, ChevronDown, Link2, MoreHorizontal, Pencil, Pin, Plus, Trash2, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { finishedLessonCount, useSiteCourses, type SiteCourse } from '../courses'
import { courseColorVars } from '../home/HomeDecor'
import { Key, PressFace, PressName } from '../ui/key'
import { MenuItem, MenuPanel } from '../ui/menu'
import {
  DEMO_SCHOOLS,
  getClassUpcomingDue,
  getDemoSchool,
  getDemoTeacher,
  pastClassesForSchool,
  type DemoClass,
} from '../v3/demoData'
import { SchoolCrest } from '../v3/SchoolCrest'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { ClassBannerPattern } from '../v3/V3Icons'
import {
  classHasPendingUpdate,
  getOrderedSchoolClasses,
  leaveClass,
  togglePinClass,
  useStudentState,
} from '../v3/studentStore'
import { AccoladesButton } from './AccoladesButton'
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
 * The School Tab (AGREED.md section 3, R3, R6, R12, R15):
 * - One-row sticky school bar: shield crest, full school name (never truncated),
 *   Official check beside the name (no town subtext), ONE Accolades icon key,
 *   and Add a Class.
 * - Official class tiles three across; Community classes after a divider.
 * - Calm tiles: banner with class name + code pill, 64px teacher face, teacher,
 *   one line of latest post, and Due Friday when due.
 * - Past Classes in a closed folder at the bottom.
 */
export function SchoolPage({ schoolId, showSema = true, onNavigate, onNotice }: SchoolPageProps) {
  const student = useStudentState()
  const { allKnown } = useSiteCourses()

  const school = getDemoSchool(schoolId) ?? DEMO_SCHOOLS[0]!
  const orderedClasses = useMemo(
    () => getOrderedSchoolClasses(student, school.id),
    [student, school.id],
  )
  const officialClasses = useMemo(
    () => orderedClasses.filter(c => c.standing === 'official'),
    [orderedClasses],
  )
  const communityClasses = useMemo(
    () => orderedClasses.filter(c => c.standing !== 'official'),
    [orderedClasses],
  )
  const pastClasses = useMemo(() => pastClassesForSchool(school.id), [school.id])
  const coursesById = useMemo(() => new Map(allKnown.map(c => [c.id, c])), [allKnown])

  const [accoladesOpen, setAccoladesOpen] = useState(false)
  const [addClassOpen, setAddClassOpen] = useState(false)
  const [pastOpen, setPastOpen] = useState(false)
  const [officialTipOpen, setOfficialTipOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<DemoClass | null>(null)

  const schoolPair = COURSE_HUE_LINE_COLORS[school.colour]
  const studentGrade = student.gradesBySchool[school.id]

  const copyClassLink = (cls: DemoClass) => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#/join/${encodeURIComponent(school.id)}/${encodeURIComponent(cls.id)}`
        : `#/join/${school.id}/${cls.id}`
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {})
    }
    onNotice?.(`Copied class link for ${cls.name}`)
  }

  const renderTile = (cls: DemoClass) => (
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
      onCopyLink={() => copyClassLink(cls)}
      onEdit={() => setEditingClass(cls)}
      onLeave={() => {
        leaveClass(cls.id)
        onNotice?.(`Left ${cls.name}`)
      }}
    />
  )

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
          <SchoolCrest school={school} size={46} className="sx-school-bar-crest" />
          <div className="sx-school-identity-copy">
            <div className="sx-school-title-row">
              <h1 className="sx-school-title">{school.name}</h1>
              {school.official !== false && (
                <button
                  type="button"
                  className="sx-school-official-btn"
                  title="Official. Checked by Syntax."
                  aria-label="Official. Checked by Syntax."
                  aria-expanded={officialTipOpen}
                  data-testid="school-official-badge"
                  onClick={() => setOfficialTipOpen(open => !open)}
                >
                  <BadgeCheck size={18} strokeWidth={2.4} aria-hidden="true" />
                </button>
              )}
              {studentGrade && (
                <span className="sx-school-grade-chip">{studentGrade}</span>
              )}
            </div>
            {officialTipOpen && (
              <span className="sx-school-official-tip" role="status">
                Official. Checked by Syntax.
              </span>
            )}
          </div>
        </div>

        <div className="sx-school-bar-actions">
          <AccoladesButton
            testId="school-accolades"
            onClick={() => setAccoladesOpen(true)}
          />

          <Key
            size="small"
            width="words"
            className="sx-school-add-key"
            data-testid="school-add-class"
            aria-label="Add a Class"
            onClick={() => setAddClassOpen(true)}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span className="sx-school-add-words">Add a Class</span>
          </Key>
        </div>
      </header>

      {orderedClasses.length > 0 ? (
        <div className="sx-school-sections">
          {officialClasses.length > 0 && (
            <section
              className="sx-class-grid"
              aria-label={`${school.name} Classes`}
              data-testid="school-classes-grid"
            >
              {officialClasses.map(renderTile)}
            </section>
          )}

          {communityClasses.length > 0 && (
            <section
              className="sx-school-community-section"
              aria-label="Community Classes"
              data-testid="school-community-classes"
            >
              {officialClasses.length > 0 && (
                <div className="sx-school-divider">
                  <span className="sx-school-divider-label">Community Classes</span>
                </div>
              )}
              <div className="sx-class-grid">
                {communityClasses.map(renderTile)}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="sx-school-empty" data-testid="school-empty">
          <h2>No Classes Yet</h2>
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
            <Archive size={16} strokeWidth={2.1} aria-hidden="true" />
            <span className="sx-past-toggle-label">Past Classes</span>
            <span className="sx-past-toggle-count">{pastClasses.length}</span>
            <ChevronDown
              size={16}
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
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={36} />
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

      <AccoladesSheet
        open={accoladesOpen}
        onClose={() => setAccoladesOpen(false)}
        onNavigate={onNavigate}
      />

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
 * Calm, Google Classroom-style raised 3D class tile:
 * - Solid class-colour banner with name, small code pill (R3), unread dot when updated,
 *   and 64px teacher face overlapping the bottom-right seam.
 * - Teacher + Official check (or Made by Student A for community).
 * - One line of the latest post + quiet time.
 * - Amber Due chip when due within the week (no noisy progress bar clutter).
 */
function SchoolClassTile({
  cls,
  schoolId,
  pinned,
  hasUpdate,
  coursesById,
  onOpen,
  onPinToggle,
  onCopyLink,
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
  onCopyLink: () => void
  onEdit: () => void
  onLeave: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const teacher = getDemoTeacher(cls.teacherId)
  const latestPost = cls.stream[0] ?? null
  const classPath = `/school/${encodeURIComponent(schoolId)}/class/${encodeURIComponent(cls.id)}`

  const upcomingDue = useMemo(
    () =>
      getClassUpcomingDue(cls, courseId => {
        const c = coursesById.get(courseId)
        return Boolean(c && c.lessons.length > 0 && finishedLessonCount(c) >= c.lessons.length)
      }),
    [cls, coursesById],
  )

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
        aria-label={`${cls.name}, ${cls.code}, ${cls.standing === 'official' ? teacher.name : `Made by ${cls.creatorName ?? 'Student A'}`}`}
        data-testid={`open-class-${cls.id}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        <div className="sx-cls-banner">
          <ClassBannerPattern colour={cls.colour} className="sx-cls-pattern" />

          <div className="sx-cls-banner-top">
            {hasUpdate && <span className="sx-cls-unread-dot" aria-label="New activity" />}
            <span className="sx-cls-code">{cls.code}</span>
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
          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={64} className="sx-cls-avatar-svg" />
        </span>

        <div className="sx-cls-body">
          <div className="sx-cls-teacher-row">
            {cls.standing === 'official' ? (
              <>
                <span className="sx-cls-teacher-name">{teacher.name}</span>
                <BadgeCheck
                  size={15}
                  strokeWidth={2.4}
                  className="sx-cls-verified-ico"
                  aria-label="Official"
                />
              </>
            ) : (
              <span className="sx-cls-community-inline">
                <Users size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Made by {cls.creatorName ?? 'Student A'}</span>
              </span>
            )}
          </div>

          {latestPost ? (
            <div className="sx-cls-stream-preview">
              <p className="sx-cls-stream-snippet">{latestPost.text}</p>
              <span className="sx-cls-stream-when">{latestPost.when}</span>
            </div>
          ) : (
            <p className="sx-cls-stream-empty">No posts yet.</p>
          )}

          {upcomingDue && (
            <div className="sx-cls-foot">
              <span className="sx-cls-due-pill" data-testid={`class-due-${cls.id}`}>
                {upcomingDue}
              </span>
            </div>
          )}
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
              {pinned ? 'Unpin' : 'Pin to Top'}
            </MenuItem>
            <MenuItem
              icon={<Link2 size={15} strokeWidth={2} />}
              testId={`class-copy-link-${cls.id}`}
              onSelect={() => {
                setMenuOpen(false)
                onCopyLink()
              }}
            >
              Copy Class Link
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
