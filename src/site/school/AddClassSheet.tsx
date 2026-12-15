import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, BadgeCheck, Check, CheckCircle2, Hash, Search, Users, X } from 'lucide-react'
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
import { SchoolCrest } from '../v3/SchoolCrest'
import { TeacherAvatar } from '../v3/TeacherAvatar'
import { joinSchoolAndClasses, useStudentState } from '../v3/studentStore'
import './addClassSheet.css'

type SheetStep = 'school-hub' | 'search-school' | 'circle' | 'grade' | 'confirmed'

/**
 * Add a Class Sheet (AGREED.md section 3, R3, R15):
 * Opens directly on the student's school classes + a class code field + quiet
 * "Another School" action. Bright mini-classroom tiles with coloured rings on
 * selection (never dark charcoal fills) and protected teacher portraits.
 */
export function AddClassSheet({
  open,
  initialSchoolId,
  initialCode = '',
  showSema = true,
  onClose,
  onAdded,
}: {
  open: boolean
  initialSchoolId: string | null
  initialMode?: 'code' | 'school'
  initialCode?: string
  showSema?: boolean
  onClose: () => void
  onAdded?: (schoolId: string, count: number) => void
}) {
  const student = useStudentState()
  const initialSchool = initialSchoolId ? getDemoSchool(initialSchoolId) : null

  const [step, setStep] = useState<SheetStep>(initialSchool ? 'school-hub' : 'search-school')
  const [code, setCode] = useState(initialCode)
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
    setSchool(s)
    setStep(s ? 'school-hub' : 'search-school')
    setCode(initialCode)
    setGrade((s && student.gradesBySchool[s.id]) || 'Grade 10')
    setQuery('')
    setPicked([])
    setConfirmed(null)
  }, [open, initialSchoolId, initialCode, student.gradesBySchool])

  const matchedCodeClass = useMemo(() => findDemoClassByCode(code), [code])
  const matchedCodeSchool = matchedCodeClass ? getDemoSchool(matchedCodeClass.schoolId) : null
  const codeNotFound = code.replace(/[^a-z0-9]/gi, '').length >= 4 && !matchedCodeClass

  const matchingSchools = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return DEMO_SCHOOLS
    const byCode = findDemoClassByCode(q)
    return DEMO_SCHOOLS.filter(
      s => s.name.toLowerCase().includes(q) || (byCode && byCode.schoolId === s.id),
    )
  }, [query])

  const classes = useMemo(() => {
    if (!school) return []
    return classesForSchoolAndGrade(school.id, grade)
  }, [school, grade])

  const officialClasses = useMemo(() => classes.filter(c => c.standing === 'official'), [classes])
  const communityClasses = useMemo(() => classes.filter(c => c.standing !== 'official'), [classes])

  const toggle = (id: string) => {
    setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const handleJoinByCode = () => {
    if (!matchedCodeClass || !matchedCodeSchool) return
    joinSchoolAndClasses(matchedCodeSchool.id, matchedCodeClass.grade, [matchedCodeClass.id])
    setConfirmed({ school: matchedCodeSchool, classes: [matchedCodeClass] })
    setStep('confirmed')
    onAdded?.(matchedCodeSchool.id, 1)
  }

  const handleJoinPicked = () => {
    if (!school) return
    const addedClasses = picked
      .map(id => getDemoClass(id))
      .filter((c): c is DemoClass => c !== null)
    joinSchoolAndClasses(school.id, grade, picked)
    if (addedClasses.length > 0) {
      setConfirmed({ school, classes: addedClasses })
      setStep('confirmed')
      onAdded?.(school.id, addedClasses.length)
    } else {
      onAdded?.(school.id, 0)
      onClose()
    }
  }

  const title =
    step === 'confirmed'
      ? 'Class Added'
      : step === 'search-school'
        ? 'Another School'
        : step === 'grade'
          ? 'Your Grade'
          : 'Add a Class'

  const renderClassOption = (cls: DemoClass) => {
    const alreadyJoined = student.joinedClassIds.includes(cls.id)
    const checked = alreadyJoined || picked.includes(cls.id)
    const teacher = getDemoTeacher(cls.teacherId)
    const pair = COURSE_HUE_LINE_COLORS[cls.colour]
    return (
      <button
        key={cls.id}
        type="button"
        disabled={alreadyJoined}
        className={`sx-ac-cls-card${checked ? ' is-selected' : ''}${alreadyJoined ? ' is-joined' : ''}`}
        aria-pressed={checked}
        data-testid={`add-class-pick-${cls.id}`}
        style={
          {
            ['--cls-light' as string]: pair.light,
            ['--cls-dark' as string]: pair.dark,
          } as CSSProperties
        }
        onClick={() => toggle(cls.id)}
      >
        <span className="sx-ac-cls-cap">
          <span className="sx-ac-cls-code">{cls.code}</span>
          <span className={`sx-ac-cls-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
            {checked && <Check size={13} strokeWidth={3} />}
          </span>
        </span>
        <span className="sx-ac-cls-body">
          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={46} />
          <span className="sx-ac-cls-copy">
            <span className="sx-ac-cls-name">{cls.name}</span>
            <span className="sx-ac-cls-teacher">
              {cls.standing === 'official' ? (
                <>
                  <span>{teacher.name}</span>
                  <BadgeCheck size={14} strokeWidth={2.4} className="sx-ac-verified" aria-label="Official" />
                </>
              ) : (
                <>
                  <Users size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span>{cls.creatorName ?? 'Student A'}</span>
                </>
              )}
              {alreadyJoined && <span className="sx-ac-joined-tag">Joined</span>}
            </span>
          </span>
        </span>
      </button>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} testId="add-class-sheet">
      <div className="sx-ac-body">
        {step === 'confirmed' && confirmed && (
          <div className="sx-ac-confirmed" data-testid="add-class-confirmed">
            <span className="sx-ac-confirmed-icon" aria-hidden="true">
              <CheckCircle2 size={30} strokeWidth={2.2} />
            </span>
            <h3 className="sx-ac-confirmed-title">
              {confirmed.classes.length === 1
                ? `Joined ${confirmed.classes[0]!.name}`
                : `Joined ${confirmed.classes.length} Classes`}
            </h3>
            <div className="sx-ac-confirmed-list">
              {confirmed.classes.map(cls => {
                const teacher = getDemoTeacher(cls.teacherId)
                return (
                  <div key={cls.id} className="sx-ac-confirmed-item">
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />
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
        )}

        {step === 'school-hub' && school && (
          <>
            <div className="sx-ac-hub-head">
              <span className="sx-ac-school-crumb">
                <SchoolCrest school={school} size={24} />
                <span>{school.name}</span>
                {school.official !== false && (
                  <BadgeCheck size={15} strokeWidth={2.4} className="sx-ac-verified" aria-label="Official" />
                )}
                <span className="sx-ac-grade-pill">{grade}</span>
              </span>
              <Key
                tone="quiet"
                size="small"
                width="words"
                data-testid="add-class-another-school"
                onClick={() => setStep('search-school')}
              >
                Another School
              </Key>
            </div>

            {/* Class code input directly on top */}
            <div className="sx-ac-code-step" data-testid="add-class-code-step">
              <label className="sx-ac-code-box">
                <Hash size={17} strokeWidth={2.3} className="sx-ac-code-ico" aria-hidden="true" />
                <input
                  type="text"
                  className="sx-ac-code-input"
                  placeholder="Enter Class Code"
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

              {matchedCodeClass && matchedCodeSchool && (() => {
                const teacher = getDemoTeacher(matchedCodeClass.teacherId)
                const alreadyIn = student.joinedClassIds.includes(matchedCodeClass.id)
                const pair = COURSE_HUE_LINE_COLORS[matchedCodeClass.colour]
                const count = allCourseIdsOfClass(matchedCodeClass).length
                return (
                  <div
                    className="sx-ac-preview"
                    data-testid="add-class-code-preview"
                    style={
                      {
                        ['--cls-light' as string]: pair.light,
                        ['--cls-dark' as string]: pair.dark,
                      } as CSSProperties
                    }
                  >
                    <div className="sx-ac-preview-head">
                      <span className="sx-ac-preview-swatch" aria-hidden="true" />
                      <div className="sx-ac-preview-copy">
                        <span className="sx-ac-preview-school">
                          <SchoolCrest school={matchedCodeSchool} size={18} />
                          <span>{matchedCodeSchool.name}</span>
                          <span>·</span>
                          <span>{matchedCodeClass.code}</span>
                        </span>
                        <h3 className="sx-ac-preview-name">{matchedCodeClass.name}</h3>
                        <span className="sx-ac-preview-teacher">
                          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={24} />
                          <span>
                            {teacher.name} · {count} {count === 1 ? 'Lesson' : 'Lessons'}
                          </span>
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
                      {alreadyIn ? 'Already Joined' : `Join ${matchedCodeClass.name}`}
                    </Key>
                  </div>
                )
              })()}

              {codeNotFound && (
                <p className="sx-ac-help" data-testid="add-class-code-not-found">
                  No class matches that code.
                </p>
              )}
            </div>

            {/* Bright school class tiles */}
            <div className="sx-ac-classes-grid" data-testid="add-class-list">
              {officialClasses.map(renderClassOption)}
            </div>

            {communityClasses.length > 0 && (
              <div className="sx-ac-community-wrap">
                <span className="sx-ac-section-label">Community Classes</span>
                <div className="sx-ac-classes-grid">
                  {communityClasses.map(renderClassOption)}
                </div>
              </div>
            )}

            <Key width="full" data-testid="add-class-done" onClick={handleJoinPicked}>
              {picked.length === 0
                ? 'Done'
                : picked.length === 1
                  ? 'Add 1 Class'
                  : `Add ${picked.length} Classes`}
            </Key>
          </>
        )}

        {step === 'search-school' && (
          <div className="sx-ac-search-step">
            {school && (
              <div className="sx-ac-nav-row">
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  data-testid="add-class-back"
                  onClick={() => setStep('school-hub')}
                >
                  <ArrowLeft size={15} strokeWidth={2.3} aria-hidden="true" />
                  Back
                </Key>
              </div>
            )}
            <label className="sx-ac-code-box">
              <Search size={17} strokeWidth={2.2} className="sx-ac-code-ico" aria-hidden="true" />
              <input
                type="search"
                className="sx-ac-search-input"
                placeholder="School Name or Class Code"
                aria-label="Find Your School"
                data-testid="add-class-school-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </label>
            {matchingSchools.length > 0 ? (
              <div className="sx-ac-schools">
                {matchingSchools.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    className="sx-key-choice sx-ac-school-tile"
                    data-testid={`add-class-school-${s.id}`}
                    onClick={() => {
                      setSchool(s)
                      setStep('circle')
                    }}
                  >
                    <SchoolCrest school={s} size={42} />
                    <span className="sx-ac-school-tile-copy">
                      <span className="sx-ac-school-tile-name">
                        <span>{s.name}</span>
                        {s.official !== false && (
                          <BadgeCheck size={15} strokeWidth={2.4} className="sx-ac-verified" aria-label="Official" />
                        )}
                      </span>
                      <span className="sx-ac-school-tile-meta">
                        {s.grades[0]} to {s.grades[s.grades.length - 1]?.replace('Grade ', '')}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="sx-ac-help">No school by that name yet.</p>
            )}
          </div>
        )}

        {step === 'circle' && school && (
          <div className="sx-ac-circle">
            <CircleJoin
              school={school}
              showSema={showSema}
              onDone={() => setStep(school.grades.length > 1 ? 'grade' : 'school-hub')}
            />
          </div>
        )}

        {step === 'grade' && school && (
          <div className="sx-ac-search-step">
            <div className="sx-ac-nav-row">
              <Key
                tone="quiet"
                size="small"
                width="words"
                data-testid="add-class-back"
                onClick={() => setStep('search-school')}
              >
                <ArrowLeft size={15} strokeWidth={2.3} aria-hidden="true" />
                Back
              </Key>
            </div>
            <div className="sx-ac-grades">
              {school.grades.map(g => (
                <button
                  key={g}
                  type="button"
                  className="sx-key-choice sx-ac-grade-key"
                  data-testid={`add-class-grade-${g.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => {
                    setGrade(g)
                    setPicked([])
                    setStep('school-hub')
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
