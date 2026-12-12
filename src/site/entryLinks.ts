// Links from the site's own pages into the app (src/landing/shared/links.ts), read once before the
// app draws:
//
// - #/start/<course id> opens one of Syntax's own courses (courses/*.syntax). It adds the course to
//   this device first, the way Add does, so the Courses page can offer a real Start button to
//   someone with no account and an empty library.
// - #/sign-in and #/sign-up open the app with the Sign In window on that tab.
//
// Each rewrites the address in place, so Back does not repeat it.
import { installSiteExtension, readInstalledExtensions } from './courses/deviceStore'
import { realCourses } from './courses/realCourses'
import { planetForSubject } from './courses/subjectPlanet'
import { logInfo, logWarn } from './core/log'
import { markHasHadCourse } from './welcome/welcomeRule'

export type EntryAction = { kind: 'sign-in'; tab: 'sign-in' | 'sign-up' } | null

export interface EntryLinkEnv {
  hash: string
  replaceHash: (hash: string) => void
}

/** Reads and rewrites the entry link, if the address holds one. Returns what the app should do next. */
export function takeEntryLink(env: EntryLinkEnv = browserEnv()): EntryAction {
  const path = env.hash.replace(/^#/, '').split('?')[0] ?? ''

  if (path === '/sign-in' || path === '/sign-up') {
    env.replaceHash('#/')
    return { kind: 'sign-in', tab: path === '/sign-up' ? 'sign-up' : 'sign-in' }
  }

  const start = /^\/start\/([^/]+)\/?$/.exec(path)
  if (start) {
    const id = decodeURIComponent(start[1]!)
    env.replaceHash(startBundledCourse(id) ? `#/course/${encodeURIComponent(id)}` : '#/library')
  }
  return null
}

/** Adds one of Syntax's own courses to this device, unless it is there already. False if there is no such course. */
export function startBundledCourse(id: string): boolean {
  if (readInstalledExtensions().some(item => item.id === id)) return true
  const doc = realCourses().get(id)
  if (!doc) {
    logWarn('courses', 'courses.start_unknown', 'A link asked to start a course Syntax does not have.', { id })
    return false
  }
  const result = installSiteExtension({
    id: doc.id,
    kind: 'course',
    name: doc.name,
    author: 'Syntax',
    doc,
    source: 'link',
    isSample: false,
  })
  if (!result.ok) {
    logWarn('courses', 'courses.start_failed', 'Could not add the course from a link.', { id, error: result.error })
    return false
  }
  markHasHadCourse()
  logInfo('courses', 'courses.started_from_link', 'Added a Syntax course from a link.', { id })
  return true
}

/** Syntax's own course for a subject planet (a category id such as 'math'), if there is one. */
export function findBundledCourse(category: string | null): { id: string; name: string; firstLesson: string | null } | null {
  if (!category) return null
  for (const doc of realCourses().values()) {
    if (planetForSubject(doc.subject ?? '') === category) {
      return { id: doc.id, name: doc.name, firstLesson: doc.lessons[0]?.name ?? null }
    }
  }
  return null
}

function browserEnv(): EntryLinkEnv {
  return {
    hash: typeof window === 'undefined' ? '' : window.location.hash,
    replaceHash: hash => {
      const url = new URL(window.location.href)
      url.hash = hash
      window.history.replaceState(window.history.state, '', url)
    },
  }
}
