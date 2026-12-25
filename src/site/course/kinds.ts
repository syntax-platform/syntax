// The page kinds this site can play, declared in the course core: its own kinds and the question
// parts. A course file is checked against these, so a page Syntax cannot show is refused at import
// with a message, never at lesson time.
import { explainProgramKind, runCodeKind } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'

/** The last two can be played and are offered to no AI until they are done. */
export const siteCourseKinds = courseKinds().register(runCodeKind).register(explainProgramKind)
