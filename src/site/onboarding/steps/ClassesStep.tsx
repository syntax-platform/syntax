import { classesForSchoolAndGrade, getDemoSchool, getDemoTeacher } from '../../student/demoData'
import { TeacherAvatar } from '../../student/TeacherAvatar'
import { Choice, Choices } from '../Choice'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** The school's classes, official first, then the clubs students run. Nothing is chosen for the person. */
export function ClassesStep({ draft, choose, next, showSema }: StepProps) {
  const school = draft.schoolId ? getDemoSchool(draft.schoolId) : null
  if (!school) return null
  const classes = classesForSchoolAndGrade(school.id, draft.grade ?? undefined)
  const toggle = (id: string) =>
    choose({ classIds: draft.classIds.includes(id) ? draft.classIds.filter(x => x !== id) : [...draft.classIds, id] })
  const group = (standing: 'official' | 'community') =>
    classes
      .filter(cls => (cls.standing === 'official') === (standing === 'official'))
      .map(cls => {
        const teacher = getDemoTeacher(cls.teacherId)
        return (
          <Choice
            key={cls.id}
            kind="checkbox"
            name="classes"
            testId={`onboarding-class-${cls.id}`}
            checked={draft.classIds.includes(cls.id)}
            onChange={() => toggle(cls.id)}
            label={cls.name}
            detail={standing === 'official' ? teacher.name : (cls.creatorName ?? teacher.name)}
            media={<TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={40} />}
          />
        )
      })
  const clubs = group('community')
  return (
    <Step
      testId="onboarding-classes"
      title="Your Classes"
      showSema={showSema}
      action={{ label: draft.classIds.length ? 'Continue' : 'Skip for Now', testId: 'onboarding-classes-done', onPress: () => next() }}
    >
      <Choices label="Classes" multiple>
        {group('official')}
      </Choices>
      {clubs.length > 0 && (
        <>
          <h2 className="sx-onb-section">Clubs and Study Groups</h2>
          <Choices label="Clubs and Study Groups" multiple>
            {clubs}
          </Choices>
        </>
      )}
    </Step>
  )
}
