// The page kinds this site can play, declared in the course core: its own kinds and the question
// parts. A course file is checked against these, so a page Syntax cannot show is refused at import
// with a message, never at lesson time.
import { runCodeKind } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'

/** `run-code` can be played and is offered to no AI until it is done. */
export const siteCourseKinds = courseKinds().register(runCodeKind)
