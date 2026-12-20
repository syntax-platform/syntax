// The account is the truth for what is in a signed-in person's Library. This device keeps a copy so
// courses open offline, and the copy is made to match the account once it answers (libraryGate.ts
// keeps the copy hidden until then).
//
// Syntax's own courses are listed on the account (`library` in its saved data). Courses made on the
// course server are listed by the server, and serverCourses.ts matches those.
import { logInfo } from '../core/log'
import { syntaxCourse } from './realCourses'
import { forgetCourseCopy, readInstalledExtensions, readLeftLibrary } from './deviceStore'
import { installOfficialCourseById } from './installCourse'

/** Ids on the account that this copy of Syntax does not know yet: kept, so an older device never drops them. */
let unknownOnAccount: string[] = []

/** The ids of Syntax's own courses in this device's Library, as the account should hold them. */
export function officialLibraryIds(): string[] {
  return [...new Set([...officialHere().map(record => record.id), ...unknownOnAccount])]
}

function officialHere() {
  const left = readLeftLibrary()
  return readInstalledExtensions().filter(record => record.kind === 'course' && record.isSample && !record.serverId && !left.has(record.id))
}

/**
 * Makes this device's Syntax courses match the account's list. Progress is never touched: a course
 * that leaves the Library keeps its progress for when it comes back.
 */
export function matchAccountLibrary(ids: readonly string[]): void {
  unknownOnAccount = ids.filter(id => !syntaxCourse(id))
  const wanted = new Set(ids)
  const here = officialHere()
  const added = ids.filter(id => !here.some(record => record.id === id) && syntaxCourse(id) && installOfficialCourseById(id))
  const gone = here.filter(record => !wanted.has(record.id) && forgetCourseCopy(record.id)).map(record => record.id)
  if (added.length > 0 || gone.length > 0) {
    logInfo('courses', 'courses.library_matched', 'Your Library now matches your account.', { added, gone })
  }
}

/** Signing out, or another account's data cleared: nothing of the last account's list is kept. */
export function forgetAccountLibrary(): void {
  unknownOnAccount = []
}
