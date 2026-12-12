// Where the site's pages point. Paths into the app are relative, so the pages work under any base the
// site is built for: the app sits one folder up from /landing/, /courses/, /make/, /open-source/ and
// /changelog/.

export const GITHUB_ORG = 'syntax-platform'
export const GITHUB_REPO = `${GITHUB_ORG}/syntax`
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`
export const GITHUB_PULLS_URL = `${GITHUB_REPO_URL}/pulls?q=is%3Apr+is%3Amerged+base%3Anext`

export const APP_URL = '../'
/** Onboarding, the first thing a new learner does. */
export const APP_WELCOME_URL = '../#/welcome'
/** The app with the Sign In window open (src/site/entryLinks.ts). */
export const APP_SIGN_IN_URL = '../#/sign-in'
export const APP_CREATE_URL = '../#/create'
export const LANDING_URL = '../landing/'
export const COURSES_URL = '../courses/'
export const CHANGELOG_URL = '../changelog/'
export const MAKE_URL = '../make/'
export const OPEN_SOURCE_URL = '../open-source/'
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`
export const GITHUB_OPEN_PULLS_URL = `${GITHUB_REPO_URL}/pulls`
export const GITHUB_PLAN_URL = `${GITHUB_REPO_URL}/tree/next/plan`

/** Opens one of Syntax's own courses in the app, adding it on this device first (src/site/entryLinks.ts). */
export function startCourseUrl(courseId: string): string {
  return `../#/start/${encodeURIComponent(courseId)}`
}

/**
 * Where Start Learning goes. Someone new goes into onboarding. Someone who has been through it, or
 * has a course, goes to their own Home. The two keys are the app's (index.html reads the same ones).
 */
export function startLearningUrl(storage: Pick<Storage, 'getItem'> | null = safeStorage()): string {
  if (!storage) return APP_WELCOME_URL
  try {
    if (storage.getItem('syntax.site.had-course.v1') === '1') return APP_URL
    const prefs = JSON.parse(storage.getItem('syntax.site.prefs.v1') || '{}') as { onboarding?: { status?: string } }
    const status = prefs.onboarding?.status
    if (status === 'done' || status === 'skipped') return APP_URL
  } catch {
    // Unreadable prefs: treat as new.
  }
  return APP_WELCOME_URL
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/**
 * Whether this build can connect an AI to Syntax yet: true once Syntax's link (the same setting the
 * app's Create reads) is set for the build. The pages only say whether it is on, never the link.
 */
export function connectSwitchedOn(): boolean {
  return !!(import.meta.env.VITE_SYNTAX_CONNECT_URL as string | undefined)?.trim()
}
