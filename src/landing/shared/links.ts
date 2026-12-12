// Where the landing page and the changelog point. Paths into the app are relative, so the pages
// work under any base the site is built for (the app sits one folder up from /about/, /make/, /open/ and /changelog/).

export const GITHUB_ORG = 'syntax-platform'
export const GITHUB_REPO = `${GITHUB_ORG}/syntax`
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`
export const GITHUB_PULLS_URL = `${GITHUB_REPO_URL}/pulls?q=is%3Apr+is%3Amerged+base%3Anext`

export const APP_URL = '../'
export const APP_LIBRARY_URL = '../#/library'
export const APP_PROFILE_URL = '../#/profile'
export const APP_CREATE_URL = '../#/create'
export const ABOUT_URL = '../about/'
export const CHANGELOG_URL = '../changelog/'
export const MAKE_URL = '../make/'
export const OPEN_URL = '../open/'
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`
export const GITHUB_OPEN_PULLS_URL = `${GITHUB_REPO_URL}/pulls`
export const GITHUB_PLAN_URL = `${GITHUB_REPO_URL}/tree/next/plan`
