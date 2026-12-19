import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { DEMO_SCHOOLS, findDemoClassByCode, getDemoSchool } from '../../student/demoData'
import { SchoolCrest } from '../../student/TeacherAvatar'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import { onlyGrade, type StepProps } from '../flow'

/** Search for a school by name, or type a class code from a teacher, which joins that class directly. */
export function FindSchoolStep({ arrival, draft, choose, next, showSema }: StepProps) {
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState(false)
  const code = useMemo(() => findDemoClassByCode(query.trim()), [query])
  const schools = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? DEMO_SCHOOLS.filter(school => school.name.toLowerCase().includes(q)) : DEMO_SCHOOLS
  }, [query])
  const codeSchool = code ? getDemoSchool(code.schoolId) : null
  const chosen = draft.schoolId !== null
  const askOnlyAboutSchool = arrival.kind === 'general' && arrival.schoolOnly

  return (
    <Step
      testId="onboarding-find-school"
      title={askOnlyAboutSchool ? 'Does Your School Use Syntax?' : 'Find Your School'}
      showSema={showSema}
      action={{
        label: 'Continue',
        testId: 'onboarding-school-continue',
        waiting: !chosen,
        onPress: () => (chosen ? next() : setAsked(true)),
      }}
      hint={asked && !chosen && <p role="status">Choose your school to go on.</p>}
    >
      <div className="sx-onb-search" data-testid="onboarding-school-search">
        <Search size={20} strokeWidth={2.2} aria-hidden="true" />
        <input
          type="search"
          placeholder="School name or class code"
          aria-label="School name or class code"
          data-testid="onboarding-school-input"
          value={query}
          onChange={event => setQuery(event.target.value)}
          // Enter searches; it does not press the key for a school not chosen yet.
          onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
        />
      </div>
      <Choices label="Schools">
        {code && codeSchool && (
          <Choice
            name="school"
            testId={`onboarding-code-match-${code.id}`}
            checked={draft.classId === code.id}
            onChange={() => choose({ schoolId: codeSchool.id, classId: code.id, grade: code.grade, classIds: [] })}
            label={code.name}
            detail={codeSchool.name}
            media={<SchoolCrest school={codeSchool} size={36} />}
          />
        )}
        {schools.map(school => (
          <Choice
            key={school.id}
            name="school"
            testId={`onboarding-school-${school.id}`}
            checked={draft.schoolId === school.id && draft.classId === null}
            onChange={() => choose({ schoolId: school.id, classId: null, grade: onlyGrade(school), classIds: [] })}
            label={school.name}
            detail={school.town}
            media={<SchoolCrest school={school} size={36} />}
          />
        ))}
      </Choices>
      {schools.length === 0 && !code && (
        <p className="sx-onb-note" role="status" data-testid="onboarding-school-not-found">
          No school by that name yet. Your teacher's link adds you in one step.
        </p>
      )}
    </Step>
  )
}
