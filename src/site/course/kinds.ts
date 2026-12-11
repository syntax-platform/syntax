// The page kinds this site can play, declared in the course core. A course file is checked against
// these, so a page Syntax cannot show is refused at import with a message, never at lesson time.
import { builtInKinds } from '@syntax-platform/course'

export const siteCourseKinds = builtInKinds()
