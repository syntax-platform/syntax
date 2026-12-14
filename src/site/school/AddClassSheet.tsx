import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCircle2, Hash, School, Search, Users, X } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { CircleJoin } from '../onboarding/CircleJoin'
import {
  DEMO_SCHOOLS,
  allCourseIdsOfClass,
  classesForSchoolAndGrade,
  findDemoClassByCode,
  getDemoClass,
  getDemoSchool,
  getDemoTeacher,
  type DemoClass,
  type DemoSchool,
} from '../v3/demoData'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'
import { joinSchoolAndClasses, useStudentState } from '../v3/studentStore'
import './addClassSheet.css'

type Mode = 'code' | 'school'
type SchoolStep = 'search' | 'circle' | 'grade' | 'classes'

const QUICK_DEMO_CODES = ['MATH-10A', 'WAVE-10B', 'CLUB-10C', 'LAB-204'] as const

/**
 * Redesigned Add a Class Sheet:
 * Lets a student join a class either by Class Code (Google Classroom style, with
 * live class & teacher preview) or by Finding Their School (search -> circle join
 * -> grade -> classes), followed by a clear confirmation screen.
 */
export function AddClassSheet({
  open,
  initialSchoolId,
  initialMode = 'code',
  initialCode = '',
  showSema = true,
  onClose,
  onAdded,
}: {
  open: boolean
  initialSchoolId: string | null
  initialMode?: Mode
  initialCode?: string
  showSema?: boolean
  onClose: () => void
  onAdded?: (schoolId: string, count: number) => void
}) {
  const student = useStudentState()
  const initialSchool = initialSchoolId ? getDemoSchool(initialSchoolId) : null

  const [mode, setMode] = useState<Mode>(initialMode)
  const [code, setCode] = useState(initialCode)
  const [step, setStep] = useState<SchoolStep>(initialSchool ? 'classes' : 'search')
  const [query, setQuery] = useState('')
  const [school, setSchool] = useState<DemoSchool | null>(initialSchool)
  const [grade, setGrade] = useState<string>(
    (initialSchool && student.gradesBySchool[initialSchool.id]) || 'Grade 10',
  )
  const [picked, setPicked] = useState<string[]>([])
  const [confirmed, setConfirmed] = useState<{ school: DemoSchool; classes: DemoClass[] } | null>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current
    wasOpenRef.current = open
    if (!justOpened) return
    const s = initialSchoolId ? getDemoSchool(initialSchoolId) : null
    setMode(initialMode)
    setCode(initialCode)
    setSchool(s)
    setStep(s ? 'classes' : 'search')
    setGrade((s && student.gradesBySchool[s.id]) || 'Grade 10')
    setQuery('')
    setPicked([])
    setConfirmed(null)
  }, [open, initialSchoolId, initialMode, initialCode, student.gradesBySchool])

  const matchedCodeClass = useMemo(() => findDemoClassByCode(code), [code])
  const matchedCodeSchool = matchedCodeClass ? getDemoSchool(matchedCodeClass.schoolId) : null
  const codeNotFound = code.replace(/[^a-z0-9]/gi, '').length >= 4 && !matchedCodeClass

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

  const handleJoinByCode = () => {
    if (!matchedCodeClass || !matchedCodeSchool) return
    joinSchoolAndClasses(matchedCodeSchool.id, matchedCodeClass.grade, [matchedCodeClass.id])
    setConfirmed({ school: matchedCodeSchool, classes: [matchedCodeClass] })
    onAdded?.(matchedCodeSchool.id, 1)
  }

  const handleJoinFromSchool = () => {
    if (!school) return
    const addedClasses = picked
      .map(id => getDemoClass(id))
      .filter((c): c is DemoClass => c !== null)
    joinSchoolAndClasses(school.id, grade, picked)
    if (addedClasses.length > 0) {
      setConfirmed({ school, classes: addedClasses })
      onAdded?.(school.id, addedClasses.length)
    } else {
      onAdded?.(school.id, 0)
      onClose()
    }
  }

  const title = confirmed
    ? 'Class Added'
    : mode === 'code'
      ? 'Join a Class'
      : step === 'search'
        ? 'Find Your School'
        : step === 'grade'
          ? 'Your Grade'
          : 'Add a Class'

  const description = confirmed
    ? `Ready in ${confirmed.school.name}`
    : mode === 'code'
      ? 'Enter a class code from your teacher, or browse by school.'
      : step === 'classes' && school
        ? `${school.name} · ${grade}`
        : undefined

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      testId="add-class-sheet"
    >
      <div className="sx-ac-body">
        {confirmed ? (
          <div className="sx-ac-confirmed" data-testid="add-class-confirmed">
            <span className="sx-ac-confirmed-icon" aria-hidden="true">
              <CheckCircle2 size={30} strokeWidth={2.2} />
            </span>
            <h3 className="sx-ac-confirmed-title">
              {confirmed.classes.length === 1
                ? `You Joined ${confirmed.classes[0]!.name}`
                : `You Joined ${confirmed.classes.length} Classes`}
            </h3>
            <div className="sx-ac-confirmed-list">
              {confirmed.classes.map(cls => {
                const teacher = getDemoTeacher(cls.teacherId)
                return (
                  <div key={cls.id} className="sx-ac-confirmed-item">
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={36} />
                    <div className="sx-ac-confirmed-copy">
                      <span className="sx-ac-confirmed-name">{cls.name}</span>
                      <span className="sx-ac-confirmed-teacher">
                        {teacher.name} · {confirmed.school.name}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="sx-ac-confirmed-actions">
              <Key size="small" width="words" data-testid="add-class-confirm-done" onClick={onClose}>
                Done
              </Key>
            </div>
          </div>
        ) : (
          <>
            <div className="sx-ac-tabs" role="tablist" aria-label="How to add a class">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'code'}
                aria-pressed={mode === 'code'}
                className="sx-key-choice sx-ac-tab"
                data-testid="add-class-tab-code"
                onClick={() => setMode('code')}
              >
                <Hash size={16} strokeWidth={2.3} aria-hidden="true" />
                Class Code
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'school'}
                aria-pressed={mode === 'school'}
                className="sx-key-choice sx-ac-tab"
                data-testid="add-class-tab-school"
                onClick={() => setMode('school')}
              >
                <School size={16} strokeWidth={2.2} aria-hidden="true" />
                By School
              </button>
            </div>

            {mode === 'code' && (
              <div className="sx-ac-code-step" data-testid="add-class-code-step">
                <p className="sx-ac-help">
                  Ask your teacher for the class code, then enter it below to preview the class before joining.
                </p>

                <label className="sx-ac-code-box">
                  <Hash size={18} strokeWidth={2.3} className="sx-ob-search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    className="sx-ac-code-input"
                    placeholder="Class Code (e.g. MATH-10A)"
                    aria-label="Class Code"
                    data-testid="add-class-code-input"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                  />
                  {code && (
                    <button
                      type="button"
                      className="sx-ac-clear"
                      aria-label="Clear Class Code"
                      onClick={() => setCode('')}
                    >
                      <X size={14} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                  )}
                </label>

                <div className="sx-ac-sample-codes">
                  <span className="sx-ac-sample-label">Try a demo code:</span>
                  {QUICK_DEMO_CODES.map(sample => (
                    <button
                      key={sample}
                      type="button"
                      className="sx-key-choice sx-ac-sample-chip"
                      data-testid={`add-class-sample-${sample}`}
                      onClick={() => setCode(sample)}
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                {matchedCodeClass && matchedCodeSchool && (() => {
                  const teacher = getDemoTeacher(matchedCodeClass.teacherId)
                  const alreadyIn = student.joinedClassIds.includes(matchedCodeClass.id)
                  const pair = COURSE_HUE_LINE_COLORS[matchedCodeClass.colour]
                  const lessonSets = allCourseIdsOfClass(matchedCodeClass).length
                  return (
                    <div
                      className="sx-ac-preview"
                      data-testid="add-class-code-preview"
                      style={{
                        ['--cls-light' as string]: pair.light,
                        ['--cls-dark' as string]: pair.dark,
                      }}
                    >
                      <div className="sx-ac-preview-head">
                        <span className="sx-ac-preview-swatch" aria-hidden="true" />
                        <div className="sx-ac-preview-copy">
                          <span className="sx-ac-preview-school">
                            <SchoolCrest school={matchedCodeSchool} size={18} />
                            {matchedCodeSchool.name} · {matchedCodeClass.grade}
                          </span>
                          <h3 className="sx-ac-preview-name">{matchedCodeClass.name}</h3>
                          <span className="sx-ac-preview-teacher">
                            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={24} />
                            {teacher.name} · {lessonSets} {lessonSets === 1 ? 'Lesson Set' : 'Lesson Sets'}
                          </span>
                        </div>
                      </div>
                      <Key
                        width="full"
                        waiting={alreadyIn}
                        disabled={alreadyIn}
                        data-testid="add-class-code-join"
                        onClick={handleJoinByCode}
                      >
                        {alreadyIn ? 'Already in Your Classes' : `Join ${matchedCodeClass.name}`}
                      </Key>
                    </div>
                  )
                })()}

                {codeNotFound && (
                  <div className="sx-ac-code-miss" data-testid="add-class-code-not-found">
                    <p className="sx-ac-help">
                      No class matches that code. Double check the letters with your teacher, or search by school instead.
                    </p>
                    <Key
                      tone="quiet"
                      size="small"
                      width="words"
                      onClick={() => setMode('school')}
                    >
                      Browse by School
                    </Key>
                  </div>
                )}
              </div>
            )}

            {mode === 'school' && (
              <>
                {step !== 'search' && (
                  <div className="sx-ac-nav-row">
                    <Key
                      tone="quiet"
                      size="small"
                      width="words"
                      data-testid="add-class-back"
                      onClick={() => {
                        if (step === 'classes') setStep('grade')
                        else setStep('search')
                      }}
                    >
                      <ArrowLeft size={15} strokeWidth={2.3} aria-hidden="true" />
                      Back
                    </Key>
                    {step === 'classes' && school && (
                      <Key
                        tone="quiet"
                        size="small"
                        width="words"
                        data-testid="add-class-another-school"
                        onClick={() => setStep('search')}
                      >
                        Another School
                      </Key>
                    )}
                  </div>
                )}

                {step === 'search' && (
                  <div className="sx-ac-search-step">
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
                      <div className="sx-ac-schools">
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
                                <SchoolCrest school={s} size={26} />
                              </span>
                              <span className="sx-ob-school-name">{s.name}</span>
                              <span className="sx-ob-school-town">{s.town}</span>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="sx-ac-help" style={{ textAlign: 'center' }}>
                        Can&apos;t find it? Ask your teacher for your class code.
                      </p>
                    )}
                  </div>
                )}

                {step === 'circle' && school && (
                  <div className="sx-ac-circle">
                    <CircleJoin school={school} showSema={showSema} onDone={() => setStep('grade')} />
                  </div>
                )}

                {step === 'grade' && school && (
                  <div className="sx-ac-grades">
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
                    <div className="sx-ac-list">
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
                            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={36} />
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
                              <span className="sx-ac-class-meta">
                                <span>{teacher.name}</span>
                                <span className="sx-ac-code-tag">{cls.joinCode}</span>
                                {alreadyJoined && <span>· Added</span>}
                              </span>
                            </span>
                            <span className={`sx-ob-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
                              {checked && <Check size={14} strokeWidth={3} />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    <Key width="full" data-testid="add-class-done" onClick={handleJoinFromSchool}>
                      {picked.length === 0
                        ? 'Done'
                        : picked.length === 1
                          ? 'Add 1 Class'
                          : `Add ${picked.length} Classes`}
                    </Key>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
