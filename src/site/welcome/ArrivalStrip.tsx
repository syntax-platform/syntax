import { describeArrivalStrip } from '../onboarding/arrivalLink'
import { SchoolCrest } from '../student/SchoolCrest'
import { TeacherAvatar } from '../student/TeacherAvatar'

/** What the link this person opened leads to, above the form they have to fill in first. */
export function ArrivalStrip({ route }: { route: string | null }) {
  const info = describeArrivalStrip(route)
  if (!info) return null
  const [picture, words] =
    info.kind === 'class-link'
      ? [<SchoolCrest school={info.school} size={28} />, `To join ${info.cls.name} at ${info.school.name}`]
      : info.kind === 'school'
        ? [<SchoolCrest school={info.school} size={28} />, `To join ${info.school.name}`]
        : [
            <TeacherAvatar avatar={info.friend.avatar} name="" size={28} />,
            `To open ${info.lessonTitle} from ${info.friend.name}`,
          ]
  return (
    <p className="sx-wel-arrival" data-testid="welcome-arrival-strip">
      {picture}
      {words}
    </p>
  )
}
