import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { logInfo } from '../../core/log'
import { CircleJoin } from '../../onboarding/CircleJoin'
import { Key } from '../../ui/key'
import { Row, RowList } from '../../ui/page'
import { Sheet } from '../../ui/sheet'
import { findDemoClassByCode, getDemoSchool, type DemoClass, type DemoSchool } from '../../student/demoData'
import { joinSchoolAndClasses, useStudentState } from '../../student/studentStore'
import { ClassArt } from './ClassArt'
import { classMaker } from './classFacts'
import { FindSchool } from './FindSchool'
import { PickClasses } from './PickClasses'
import './school.css'
import './classSheets.css'

type Step = 'classes' | 'school' | 'welcome' | 'grade' | 'added'

const TITLES: Record<Step, string> = {
  classes: 'Add a Class',
  school: 'Find Your School',
  welcome: 'Add a Class',
  grade: 'Your Grade',
  added: 'Class Added',
}

export interface AddClassSheetProps {
  open: boolean
  /** Null asks for the school first. */
  initialSchoolId: string | null
  initialMode?: 'code' | 'school'
  initialCode?: string
  showSema?: boolean
  onClose: () => void
  onAdded?: (schoolId: string, count: number) => void
}

/** Adds classes from your school's list or a teacher's code. A new school is found and greeted first. */
export function AddClassSheet(props: AddClassSheetProps) {
  const { open, onClose } = props
  // Every opening starts afresh, and the last screen stays while the sheet closes.
  const [visit, setVisit] = useState(0)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (open && !wasOpen.current) setVisit(count => count + 1)
    wasOpen.current = open
  }, [open])
  const [title, setTitle] = useState('')

  return (
    <Sheet open={open} onClose={onClose} title={title || TITLES.classes} testId="add-class-sheet">
      <AddClassSteps key={visit} {...props} onTitle={setTitle} />
    </Sheet>
  )
}

function AddClassSteps({ initialSchoolId, initialCode = '', showSema = true, onClose, onAdded, onTitle }: AddClassSheetProps & { onTitle: (title: string) => void }) {
  const student = useStudentState()
  const [school, setSchool] = useState<DemoSchool | null>(() =>
    getDemoSchool(initialSchoolId ?? findDemoClassByCode(initialCode)?.schoolId ?? ''))
  const [step, setStep] = useState<Step>(school ? 'classes' : 'school')
  const [code, setCode] = useState(initialCode)
  const [grade, setGrade] = useState(() => (school && student.gradesBySchool[school.id]) || school?.grades[1] || 'Grade 10')
  const [added, setAdded] = useState<DemoClass[]>([])

  useEffect(() => onTitle(step === 'added' && added.length > 1 ? 'Classes Added' : TITLES[step]), [step, added, onTitle])

  const add = (classes: DemoClass[]) => {
    const first = classes[0]
    if (!first) return
    // A code can belong to another school than the one on screen.
    const own = first.schoolId === school?.id
    joinSchoolAndClasses(first.schoolId, own ? grade : first.grade, classes.map(cls => cls.id))
    logInfo('school', 'class.added', `Added ${classes.length} classes.`, { classIds: classes.map(cls => cls.id) })
    setAdded(classes)
    setStep('added')
    onAdded?.(first.schoolId, classes.length)
  }

  const back = (to: Step) => (
    <button type="button" className="sx-class-link sx-class-back" data-testid="add-class-back" onClick={() => setStep(to)}>
      <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
      Back
    </button>
  )

  if (step === 'school') {
    return (
      <>
        {school && back('classes')}
        <FindSchool
          onPick={(found, typedCode) => {
            setSchool(found)
            setCode(typedCode)
            setStep('welcome')
          }}
        />
      </>
    )
  }

  if (step === 'welcome' && school) {
    return (
      <div className="sx-class-welcome">
        <CircleJoin school={school} showSema={showSema} onDone={() => setStep(school.grades.length > 1 ? 'grade' : 'classes')} />
      </div>
    )
  }

  if (step === 'grade' && school) {
    return (
      <>
        {back('school')}
        <RowList>
          {school.grades.map(name => (
            <Row
              key={name}
              title={name}
              end={<ChevronRight size={18} strokeWidth={2} aria-hidden="true" />}
              testId={`add-class-grade-${name.toLowerCase().replace(/\s+/g, '-')}`}
              onPress={() => {
                setGrade(name)
                setStep('classes')
              }}
            />
          ))}
        </RowList>
      </>
    )
  }

  if (step === 'added') {
    return (
      <div className="sx-class-form" data-testid="add-class-confirmed">
        <RowList>
          {added.map(cls => (
            <Row
              key={cls.id}
              icon={<ClassArt cls={cls} className={`sx-class-thumb sx-lib-hue-${cls.colour}`} />}
              title={cls.name}
              meta={`${classMaker(cls)}, ${getDemoSchool(cls.schoolId)?.name ?? ''}`}
            />
          ))}
        </RowList>
        <Key width="full" data-testid="add-class-confirm-done" onClick={onClose}>Done</Key>
      </div>
    )
  }

  return school && (
    <PickClasses key={school.id} school={school} grade={grade} initialCode={code} onAnotherSchool={() => setStep('school')} onAdd={add} />
  )
}
