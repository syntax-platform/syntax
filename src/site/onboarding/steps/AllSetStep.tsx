import { Sema } from '../../semaSwitch'
import { Step } from '../Frame'
import type { StepProps } from '../flow'

/** The end: Sema cheers, and one key opens Home. */
export function AllSetStep({ finish, showSema }: StepProps) {
  return (
    <Step
      testId="onboarding-all-set"
      title="You're All Set"
      cheer
      action={{ label: 'Start Learning', testId: 'onboarding-finish', onPress: finish }}
    >
      <div className="sx-onb-invite">
        {showSema && <Sema variant="full" size={132} state="celebrate" expression="excited" showTail={true} interactive={false} followCursor={false} decorative={true} />}
      </div>
    </Step>
  )
}
