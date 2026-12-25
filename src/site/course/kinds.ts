// The page kinds this site can play, declared in the course core: its own kinds and the question
// parts. A course file is checked against these, so a page Syntax cannot show is refused at import
// with a message, never at lesson time.
import { courseKinds } from '@syntax-platform/course/parts'

export const siteCourseKinds = courseKinds()
