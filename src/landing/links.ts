/** Where the landing page and the changelog point. One place, so a move is one edit. */
export const GITHUB_ORG = 'https://github.com/syntax-platform'
export const GITHUB_REPO = 'syntax-platform/syntax'
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`
export const COURSE_REPO_URL = 'https://github.com/syntax-platform/syntax-course'

/** The app, from a page one folder below it (about/, changelog/). */
export const APP_URL = '../'
export const LANDING_URL = '../about/'
export const CHANGELOG_URL = '../changelog/'

export function pullUrl(number: number): string {
  return `${GITHUB_REPO_URL}/pull/${number}`
}

export interface Repository {
  name: string
  url: string
  /** One plain line: what it is for a person, not how it is built. */
  line: string
}

export const REPOSITORIES: readonly Repository[] = [
  { name: 'syntax', url: GITHUB_REPO_URL, line: 'The app: the Library, lessons, your progress, Sema.' },
  { name: 'syntax-course', url: COURSE_REPO_URL, line: 'The course format, its checks and a command line to make courses.' },
  { name: 'syntax-canvas', url: 'https://github.com/syntax-platform/syntax-canvas', line: 'Syntax Canvas, where you make a course on a canvas, alone or with an AI.' },
  { name: 'syntax-official-extensions', url: 'https://github.com/syntax-platform/syntax-official-extensions', line: 'The first courses and tools, made the way anyone can make them.' },
]
