// The page kinds this site can play, declared in the course core. A course file is checked against
// these, so a page Syntax cannot show is refused at import with a message, never at lesson time.
// The core's own kinds come first; the product study's question parts are added from their
// declarations (partPages.tsx).
import { builtInKinds } from '@syntax-platform/course'
import { partKindDeclarations } from './partPages'

export const siteCourseKinds = builtInKinds()
for (const declaration of partKindDeclarations()) siteCourseKinds.register(declaration)
