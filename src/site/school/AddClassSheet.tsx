import { useEffect, useMemo, useState } from 'react'
import { Check, Search, Users } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { CircleJoin } from '../onboarding/CircleJoin'
import {
  DEMO_SCHOOLS,
  classesForSchoolAndGrade,
  getDemoSchool,
  getDemoTeacher,
  type DemoSchool,
} from '../v3/demoData'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'
import { joinSchoolAndClasses, useStudentState } from '../v3/studentStore'

type Step = 'search' | 'circle' | 'grade' | 'classes'

/**
 * Add a Class sheet (EXPERIENCE.md section 5.3):
 * opens the Join Your School steps in a pop-up / swipe-up sheet, starting at
 * classes when already in that school, with a quiet "Another School" at the top.
 */
export function AddClassSheet({
  open,
  initialSchoolId,
  showSema = true,
  onClose,
  onAdded,
}: {
  open: boolean
  initialSchoolId: string | null
  showSema?: boolean
  onClose: () => void
  onAdded?: (schoolId: string, count: number) => void
}) {
  const student = useStudentState()
  const initialSchool = initialSchoolId ? getDemoSchool(initialSchoolId) : null
  const [step, setStep] = useState<Step>(initialSchool ? 'classes' : 'search')
  const [query, setQuery] = useState('')
  const [school, setSchool] = useState<DemoSchool | null>(initialSchool)
  const [grade, setGrade] = useState<string>(
    (initialSchool && student.gradesBySchool[initialSchool.id]) || 'Grade 10',
  )
  const [picked, setPicked] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    const s = initialSchoolId ? getDemoSchool(initialSchoolId) : null
    setSchool(s)
    setStep(s ? 'classes' : 'search')
    setGrade((s && student.gradesBySchool[s.id]) || 'Grade 10')
    setQuery('')
    setPicked([])
  }, [open, initialSchoolId, student.gradesBySchool])

  const matchingSchools = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return DEMO_SCHOOLS
    return DEMO_SCHOOLS.filter(
      s => s.name.toLowerCase().includes(q) || s.town.toLowerCase().includes(q),
    )
  }, [query])

  const classes = useMemo(() => {
    if (!school) return []
    return classesForSchoolAndGrade(school.id, grade)
  }, [school, grade])

  const toggle = (id: string) => {
    setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const handleDone = () => {
    if (!school) return
    joinSchoolAndClasses(school.id, grade, picked)
    onAdded?.(school.id, picked.length)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={step === 'search' ? 'Join a School' : step === 'grade' ? 'Your Grade' : 'Add a Class'}
      description={step === 'classes' && school ? `${school.name} · ${grade}` : undefined}
      testId="add-class-sheet"
    >
      <div className="sx-add-cls-body">
        {step === 'classes' && (
          <div className="sx-add-cls-top">
            <Key
              tone="quiet"
              size="small"
              width="words"
              data-testid="add-class-another-school"
              onClick={() => setStep('search')}
            >
              Another School
            </Key>
          </div>
        )}

        {step === 'search' && (
          <div className="sx-add-cls-search-step">
            <label className="sx-ob-search-box">
              <Search size={18} strokeWidth={2.2} className="sx-ob-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="sx-ob-search-input"
                placeholder="Find Your School"
                aria-label="Find Your School"
                data-testid="add-class-school-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </label>
            {matchingSchools.length > 0 ? (
              <div className="sx-add-cls-schools">
                {matchingSchools.map(s => {
                  const pair = COURSE_HUE_LINE_COLORS[s.colour]
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className="sx-key-choice sx-ob-school-btn"
                      data-layout="tile"
                      data-testid={`add-class-school-${s.id}`}
                      style={{
                        ['--school-light' as string]: pair.light,
                        ['--school-dark' as string]: pair.dark,
                      }}
                      onClick={() => {
                        setSchool(s)
                        setStep('circle')
                      }}
                    >
                      <span className="sx-ob-school-mark">
                        <SchoolCrest mark={s.mark} size={26} />
                      </span>
                      <span className="sx-ob-school-name">{s.name}</span>
                      <span className="sx-ob-school-town">{s.town}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="sx-ob-sub" style={{ textAlign: 'center' }}>
                Can&apos;t find it? Ask your teacher for your class link.
              </p>
            )}
          </div>
        )}

        {step === 'circle' && school && (
          <div className="sx-add-cls-circle">
            <CircleJoin school={school} showSema={showSema} onDone={() => setStep('grade')} />
          </div>
        )}

        {step === 'grade' && school && (
          <div className="sx-add-cls-grades">
            {school.grades.map(g => (
              <button
                key={g}
                type="button"
                className="sx-key-choice"
                data-testid={`add-class-grade-${g.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => {
                  setGrade(g)
                  setPicked([])
                  setStep('classes')
                }}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {step === 'classes' && school && (
          <>
            <div className="sx-add-cls-list">
              {classes.map(cls => {
                const alreadyJoined = student.joinedClassIds.includes(cls.id)
                const checked = alreadyJoined || picked.includes(cls.id)
                const teacher = getDemoTeacher(cls.teacherId)
                const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                return (
                  <button
                    key={cls.id}
                    type="button"
                    disabled={alreadyJoined}
                    className="sx-key-choice sx-ob-class-btn"
                    aria-pressed={checked}
                    data-testid={`add-class-pick-${cls.id}`}
                    style={{
                      ['--cls-light' as string]: pair.light,
                      ['--cls-dark' as string]: pair.dark,
                    }}
                    onClick={() => toggle(cls.id)}
                  >
                    <span className="sx-ob-class-swatch" aria-hidden="true" />
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={34} />
                    <span className="sx-ob-class-text">
                      <span className="sx-ob-class-name-row">
                        <span className="sx-ob-class-name">{cls.name}</span>
                        {cls.standing === 'official' ? (
                          <span className="sx-ob-standing is-official" aria-label="Official">
                            <Check size={12} strokeWidth={3} aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="sx-ob-standing is-community" aria-label="Community">
                            <Users size={12} strokeWidth={2.4} aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span className="sx-ob-class-teacher">
                        {teacher.name}
                        {alreadyJoined ? ' · Added' : ''}
                      </span>
                    </span>
                    <span className={`sx-ob-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
                      {checked && <Check size={14} strokeWidth={3} />}
                    </span>
                  </button>
                )
              })}
            </div>
            <Key width="full" data-testid="add-class-done" onClick={handleDone}>
              Done
            </Key>
          </>
        )}
      </div>
    </Sheet>
  )
}
