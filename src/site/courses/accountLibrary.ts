// The account is the truth for what is in a signed-in person's Library. This device keeps a copy so
// courses open offline, and the copy is made to match the account once it answers (libraryGate.ts
// keeps the copy hidden until then).
//
// Syntax's own courses are listed on the account (`library` in its saved data). Courses made on the
// course server are listed by the server, and serverCourses.ts matches those.
import { logInfo } from '../core/log'
import { syntaxCourse } from './realCourses'
import { forgetCourseCopy } from './deviceStore'
import { readOfficialInstalledCourseRecords } from './courseSelectors'
import { installOfficialCourseById } from './installCourse'

/** The ids of Syntax's own courses in this device's Library. */
export function officialLibraryIds(): string[] {
  return officialHere().map(record => record.id)
}

/**
 * The Library both sides should have, from the list they last agreed on, the account's and this device's: what either
 * side added or removed since is added or removed. A device that has never agreed on one takes the account's, or gives
 * its own when the account has none. A course from a newer Syntax than this one always stays on the account.
 */
export function mergeLibrary(agreed: readonly string[] | null, account: readonly string[], here: readonly string[]): string[] {
  if (!agreed) return [...new Set(account.length > 0 ? account : here)]
  const added = here.filter(id => !agreed.includes(id))
  const removed = agreed.filter(id => !here.includes(id) && syntaxCourse(id))
  return [...new Set([...account.filter(id => !removed.includes(id)), ...added])]
}

function officialHere() {
  return readOfficialInstalledCourseRecords(true)
}

/**
 * Makes this device's Syntax courses match the account's list. Progress is never touched: a course
 * that leaves the Library keeps its progress for when it comes back.
 */
export function matchAccountLibrary(ids: readonly string[]): void {
  const wanted = new Set(ids)
  const here = officialHere()
  const added = ids.filter(id => !here.some(record => record.id === id) && syntaxCourse(id) && installOfficialCourseById(id))
  const gone = here.filter(record => !wanted.has(record.id) && forgetCourseCopy(record.id)).map(record => record.id)
  if (added.length > 0 || gone.length > 0) {
    logInfo('courses', 'courses.library_matched', 'Your Library now matches your account.', { added, gone })
  }
}
