import { useMemo } from 'react'
import { logInfo } from '../../core/log'
import { realCourses } from '../../courses/realCourses'
import { getDemoTeacher } from '../../student/demoData'
import { getUnitCircleStarterCourse, installOfficialCourseById } from '../../courses/installCourse'
import { TeacherAvatar } from '../../student/TeacherAvatar'
import { markFriendAfterLessonPending } from '../arrivalLink'
import { Step } from '../Frame'
import { friendLessonTarget, type StepProps } from '../flow'

/** A friend's link: the lesson comes first. One key starts it; school questions wait until after. */
export function FriendStep({ arrival, finish, showSema }: StepProps) {
  const invite = arrival.kind === 'friend' ? arrival.invite : null
  const course = useMemo(() => {
    if (!invite) return null
    const unit = getUnitCircleStarterCourse()
    return invite.courseId === unit.id ? unit : (realCourses().get(invite.courseId) ?? unit)
  }, [invite])
  if (!invite || !course) return null
  const friend = getDemoTeacher(invite.friendId)
  const start = () => {
    installOfficialCourseById(invite.courseId)
    markFriendAfterLessonPending(invite.courseId)
    logInfo('welcome', 'onboarding.friend_started', 'Started a lesson a friend shared.', { inviteId: invite.id, courseId: invite.courseId })
    finish(friendLessonTarget(invite.courseId, course.lessons[0]?.id ?? null), { path: 'solo' })
  }
  return (
    <Step
      testId="onboarding-friend"
      title={`${friend.name} Sent You This`}
      showSema={showSema}
      action={{ label: 'Start Lesson', testId: 'onboarding-friend-start', onPress: start }}
    >
      <div className="sx-onb-invite">
        <TeacherAvatar avatar={friend.avatar} name={friend.name} size={64} />
        {invite.note && <blockquote className="sx-onb-quote">{invite.note}</blockquote>}
      </div>
      <div className="sx-onb-lesson" data-testid="onboarding-friend-lesson-tile">
        <span className="sx-onb-lesson-name">{course.name}</span>
        <span className="sx-onb-lesson-trust" data-testid="onboarding-friend-trust">
          {invite.trust === 'ai' ? `Made With AI · ${friend.name}` : 'Official Syntax Lesson'}
        </span>
      </div>
    </Step>
  )
}
