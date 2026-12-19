import { useState } from 'react'
import { getDemoSchool } from '../../student/demoData'
import { SchoolCrest } from '../../student/TeacherAvatar'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

export function GradeStep({ draft, choose, next, showSema }: StepProps) {
  const [asked, setAsked] = useState(false)
  const school = draft.schoolId ? getDemoSchool(draft.schoolId) : null
  if (!school) return null
  return (
    <Step
      testId="onboarding-grade"
      title="Your Grade"
      showSema={showSema}
      action={{
        label: 'Continue',
        testId: 'onboarding-grade-continue',
        waiting: !draft.grade,
        onPress: () => (draft.grade ? next() : setAsked(true)),
      }}
      hint={asked && !draft.grade && <p role="status">Choose your grade to go on.</p>}
    >
      <p className="sx-onb-context">
        <SchoolCrest school={school} size={22} />
        {school.name}
      </p>
      <Choices label="Grades" look="tiles">
        {school.grades.map(grade => (
          <Choice
            key={grade}
            name="grade"
            testId={`onboarding-grade-${grade.toLowerCase().replace(/\s+/g, '-')}`}
            checked={draft.grade === grade}
            // A different grade has different classes, so the classes start again.
            onChange={() => choose({ grade, classIds: [] })}
            label={grade}
          />
        ))}
      </Choices>
    </Step>
  )
}
