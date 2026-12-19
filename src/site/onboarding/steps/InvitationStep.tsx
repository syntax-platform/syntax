import { getDemoTeacher } from '../../student/demoData'
import { SchoolCrest, TeacherAvatar } from '../../student/TeacherAvatar'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** A teacher's class link or a school's link: who is inviting, and one key to join. */
export function InvitationStep({ arrival, next, showSema }: StepProps) {
  if (arrival.kind !== 'class-link' && arrival.kind !== 'school') return null
  const { school } = arrival
  const cls = arrival.kind === 'class-link' ? arrival.cls : null
  const teacher = cls ? getDemoTeacher(cls.teacherId) : null
  return (
    <Step
      testId="onboarding-invitation"
      title={cls ? `Join ${cls.name}` : `Join ${school.name}`}
      showSema={showSema}
      action={{
        label: cls ? `Join ${cls.name}` : 'Join School',
        testId: cls ? 'onboarding-join-class' : 'onboarding-join-school',
        onPress: () => next(),
      }}
    >
      <div className="sx-onb-invite">
        <SchoolCrest school={school} size={72} />
        {teacher ? (
          <p className="sx-onb-context">
            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={32} />
            {teacher.name} at {school.name}
          </p>
        ) : (
          school.official && (
            <p className="sx-onb-context" data-testid="onboarding-official-school-badge">
              Official School on Syntax
            </p>
          )
        )}
      </div>
    </Step>
  )
}
