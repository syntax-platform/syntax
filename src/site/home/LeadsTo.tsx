import { useState } from 'react'
import { useLessonAhead } from '../shell/lessonAhead'
import { useHomeOpen } from '../shell/place'

/**
 * Says which lesson Home leads to, so that it stands ready. A closed Home is only the S, and no lesson is one press away
 * from it: made there, a lesson would be in the way of the press that opens Home. Once Home was open it stays ready. Draws
 * nothing, and is a part of its own so that opening Home draws none of the rest again.
 */
export function LeadsTo({ courseId, lessonId }: { courseId: string | undefined; lessonId: string | null | undefined }) {
  const open = useHomeOpen()
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  useLessonAhead(courseId, opened ? lessonId : null, 'home')
  return null
}
