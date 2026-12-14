import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { ArrowLeft, Check, Link2, Plus } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Dialog } from '../ui/dialog'
import { Key } from '../ui/key'
import type { ClassDoc, School } from './shelf/model'
import {
  buildSchoolDirectory,
  currentClassesForSchool,
  matchSchoolByCodeOrLink,
  SchoolCrest,
} from './shelf/schoolCatalog'

export interface AddClassSheetProps {
  open: boolean
  initialSchoolId?: string | null
  today: string
  schools: ReadonlyMap<string, School>
  classes: ReadonlyMap<string, ClassDoc>
  joinedClassIds: ReadonlySet<string>
  onClose: () => void
  onSaveClasses: (school: School, selectedClassIds: string[]) => void
}

/**
 * Two-step 3D flow: "You don't add classes, you add a school with classes."
 * Step 1: Pick a school or join one via a link or join code (never asking a question the learner might not know).
 * Step 2: Tick the classes you take at that school and save.
 */
export function AddClassSheet({
  open,
  initialSchoolId = null,
  today,
  schools,
  classes,
  joinedClassIds,
  onClose,
  onSaveClasses,
}: AddClassSheetProps) {
  const directory = useMemo(() => buildSchoolDirectory(schools), [schools])
  const [step, setStep] = useState<'school' | 'classes'>('school')
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(initialSchoolId)
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [gradeFilter, setGradeFilter] = useState<string>('all')
  const [tickedIds, setTickedIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (!open) return
    setCodeInput('')
    setCodeError(null)
    setGradeFilter('all')
    if (initialSchoolId && schools.has(initialSchoolId)) {
      setSelectedSchoolId(initialSchoolId)
      setStep('classes')
      const school = schools.get(initialSchoolId)!
      const schoolClasses = currentClassesForSchool(school, classes, today)
      setTickedIds(new Set(schoolClasses.filter(c => joinedClassIds.has(c.id)).map(c => c.id)))
    } else {
      setSelectedSchoolId(null)
      setStep('school')
      setTickedIds(new Set())
    }
  }, [open, initialSchoolId, schools, classes, today, joinedClassIds])

  const activeSchool = selectedSchoolId ? (schools.get(selectedSchoolId) ?? null) : null
  const schoolClasses = useMemo(
    () => (activeSchool ? currentClassesForSchool(activeSchool, classes, today) : []),
    [activeSchool, classes, today],
  )

  const availableGrades = useMemo(() => {
    const set = new Set<string>()
    for (const c of schoolClasses) {
      for (const g of c.grades) set.add(g)
    }
    return [...set].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
  }, [schoolClasses])

  const visibleClasses = useMemo(() => {
    if (gradeFilter === 'all') return schoolClasses
    return schoolClasses.filter(c => c.grades.includes(gradeFilter))
  }, [schoolClasses, gradeFilter])

  const openSchoolStep = (school: School) => {
    setSelectedSchoolId(school.id)
    setGradeFilter('all')
    setCodeError(null)
    const list = currentClassesForSchool(school, classes, today)
    setTickedIds(new Set(list.filter(c => joinedClassIds.has(c.id)).map(c => c.id)))
    setStep('classes')
  }

  const handleJoinSubmit = (event: FormEvent) => {
    event.preventDefault()
    const match = matchSchoolByCodeOrLink(codeInput, directory)
    if (!match) {
      setCodeError('No school matched that link or code. Try ACADEMY, TUTOR, CODING, or pick a school below.')
      return
    }
    openSchoolStep(match.school)
  }

  const toggleClass = (classId: string) => {
    setTickedIds(prev => {
      const next = new Set(prev)
      if (next.has(classId)) next.delete(classId)
      else next.add(classId)
      return next
    })
  }

  const handleConfirm = () => {
    if (!activeSchool) return
    onSaveClasses(activeSchool, [...tickedIds])
    onClose()
  }

  const schoolColors = activeSchool ? COURSE_HUE_LINE_COLORS[activeSchool.colour] : null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={step === 'school' ? 'Add a School' : activeSchool?.name ?? 'Choose Classes'}
      testId="add-class-dialog"
    >
      {step === 'school' ? (
        <div className="sx-acs-body" data-testid="add-class-step-school">
          <p className="sx-acs-lead">
            Join a school with a link or code, or pick one below, then tick your classes.
          </p>

          <form className="sx-acs-join-form" onSubmit={handleJoinSubmit}>
            <div className="sx-acs-input-wrap">
              <Link2 size={17} strokeWidth={2} className="sx-acs-input-icon" aria-hidden="true" />
              <input
                type="text"
                value={codeInput}
                onChange={e => {
                  setCodeInput(e.target.value)
                  if (codeError) setCodeError(null)
                }}
                placeholder="Paste School Link or Enter Code"
                aria-label="School Link or Code"
                className="sx-acs-input"
                data-testid="add-class-code-input"
              />
            </div>
            <Key
              type="submit"
              size="small"
              width="words"
              tone="ink"
              data-testid="add-class-code-submit"
            >
              Join
            </Key>
          </form>

          {codeError && (
            <p className="sx-acs-error" role="alert" data-testid="add-class-code-error">
              {codeError}
            </p>
          )}

          <div className="sx-acs-section-label">Schools You Can Add</div>
          <div className="sx-acs-school-list" role="list">
            {directory.map(entry => {
              const pair = COURSE_HUE_LINE_COLORS[entry.school.colour]
              const count = currentClassesForSchool(entry.school, classes, today).length
              return (
                <button
                  key={entry.school.id}
                  type="button"
                  role="listitem"
                  className="sx-acs-school-tile"
                  data-testid={`add-school-option-${entry.school.id}`}
                  style={
                    {
                      '--sc-l': pair.light,
                      '--sc-d': pair.dark,
                    } as CSSProperties
                  }
                  onClick={() => openSchoolStep(entry.school)}
                >
                  <span className="sx-acs-school-crest" aria-hidden="true">
                    <SchoolCrest mark={entry.school.mark} size={20} />
                  </span>
                  <span className="sx-acs-school-copy">
                    <span className="sx-acs-school-name">{entry.school.name}</span>
                    <span className="sx-acs-school-meta">{entry.tagline}</span>
                  </span>
                  <span className="sx-acs-school-code">
                    {entry.code} · {count} {count === 1 ? 'Class' : 'Classes'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="sx-acs-body" data-testid="add-class-step-classes">
          {activeSchool && schoolColors && (
            <div
              className="sx-acs-school-banner"
              style={
                {
                  '--sc-l': schoolColors.light,
                  '--sc-d': schoolColors.dark,
                } as CSSProperties
              }
            >
              <span className="sx-acs-school-crest is-banner" aria-hidden="true">
                <SchoolCrest mark={activeSchool.mark} size={20} />
              </span>
              <div className="sx-acs-banner-copy">
                <div className="sx-acs-banner-title">Tick Your Classes</div>
                <div className="sx-acs-banner-sub">Pick as many classes as you want from {activeSchool.name}.</div>
              </div>
            </div>
          )}

          {availableGrades.length > 1 && (
            <div className="sx-acs-grades" role="group" aria-label="Filter by Grade">
              <button
                type="button"
                className={`sx-lib-3d-tab is-compact${gradeFilter === 'all' ? ' is-active' : ''}`}
                aria-pressed={gradeFilter === 'all'}
                onClick={() => setGradeFilter('all')}
              >
                <span className="sx-lib-3d-tab-face">All Grades</span>
              </button>
              {availableGrades.map(grade => (
                <button
                  key={grade}
                  type="button"
                  className={`sx-lib-3d-tab is-compact${gradeFilter === grade ? ' is-active' : ''}`}
                  aria-pressed={gradeFilter === grade}
                  onClick={() => setGradeFilter(grade)}
                >
                  <span className="sx-lib-3d-tab-face">Grade {grade}</span>
                </button>
              ))}
            </div>
          )}

          <div className="sx-acs-class-grid" role="group" aria-label="School Classes">
            {visibleClasses.map(doc => {
              const checked = tickedIds.has(doc.id)
              const pair = COURSE_HUE_LINE_COLORS[doc.colour ?? activeSchool?.colour ?? 'blue']
              return (
                <button
                  key={doc.id}
                  type="button"
                  aria-pressed={checked}
                  className={`sx-acs-class-tile${checked ? ' is-checked' : ''}`}
                  data-testid={`add-class-option-${doc.id}`}
                  style={
                    {
                      '--cl-l': pair.light,
                      '--cl-d': pair.dark,
                    } as CSSProperties
                  }
                  onClick={() => toggleClass(doc.id)}
                >
                  <span className="sx-acs-class-dot" aria-hidden="true" />
                  <span className="sx-acs-class-copy">
                    <span className="sx-acs-class-name">{doc.name}</span>
                    <span className="sx-acs-class-meta">
                      {doc.teacher ?? doc.subject}
                      {doc.grades.length > 0 ? ` · Grade ${doc.grades.join(', ')}` : ''}
                    </span>
                  </span>
                  <span className={`sx-acs-check${checked ? ' is-on' : ''}`} aria-hidden="true">
                    {checked ? <Check size={15} strokeWidth={3} /> : <Plus size={15} strokeWidth={2.5} />}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="sx-acs-footer">
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="add-class-back"
              onClick={() => setStep('school')}
            >
              <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>Change School</span>
            </Key>

            <Key
              size="small"
              width="words"
              tone="ink"
              data-testid="add-class-save"
              onClick={handleConfirm}
            >
              <span>
                {tickedIds.size === 0
                  ? 'Save'
                  : `Save ${tickedIds.size} ${tickedIds.size === 1 ? 'Class' : 'Classes'}`}
              </span>
            </Key>
          </div>
        </div>
      )}
    </Dialog>
  )
}
