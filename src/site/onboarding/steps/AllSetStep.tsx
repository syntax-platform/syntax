import { getDemoClass, getDemoSchool } from '../../student/demoData'
import { Sema } from '../../sema/Sema'
import { CircleJoin } from '../CircleJoin'
import { Step } from '../Frame'
import { finishTarget, type StepProps } from '../flow'

/** The end: the school's ring closes around Sema (or Sema cheers), and one key opens the right page. */
export function AllSetStep({ draft, finish, showSema }: StepProps) {
  const school = draft.path === 'school' && draft.schoolId ? getDemoSchool(draft.schoolId) : null
  const cls = draft.classId ? getDemoClass(draft.classId) : null
  return (
    <Step
      testId="onboarding-all-set"
      title={school ? "You're In" : "You're All Set"}
      cheer
      action={{ label: cls ? `Open ${cls.name}` : 'Start Learning', testId: 'onboarding-finish', onPress: () => finish(finishTarget(draft)) }}
    >
      <div className="sx-onb-invite">
        {school ? (
          <CircleJoin school={school} joinedClass={cls} showSema={showSema} />
        ) : (
          showSema && <Sema variant="full" size={132} state="celebrate" expression="excited" shape="classic" skin="blueberry" showTail={true} interactive={false} followCursor={false} decorative={true} />
        )}
      </div>
    </Step>
  )
}
