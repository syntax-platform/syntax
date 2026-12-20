import type { SyntaxChannel } from '../channel'
import { logInfo } from '../log'
import { clearAllLocalAccountData } from '../sync/clerkSync'
import { newCourse } from '@syntax-platform/course'
import { installSiteExtension, setSiteExtensionEnabled } from '../../courses'
import { installOfficialCourseById, UNIT_CIRCLE_STARTER_DOC } from '../../courses/installCourse'
import { draftStore } from '../../create/drafts'
import { resetDevCreateMemory, setDevCreatePreset, type DevCreatePreset } from '../../create/space/createClient'
import { realCourses } from '../../courses/realCourses'
import { markWelcomeDone } from '../../welcome/welcomeDone'
import { WELCOME_TAB_STORAGE_KEY } from '../../welcome/welcomeTab'
import { saveCourses, type Place } from './savedWork'

/**
 * Every state a builder needs to see, each one real: it signs out, or empties this device and saves Syntax's own
 * courses at chosen places the way using the app would, then opens the screen on a fresh page. Nothing is pretend, so
 * what a state shows is what a person in that place sees (plan/blueprints/simpler-core.md, section 7).
 *
 * `needs`: `nothing` works signed out; `account` needs someone signed in; `test-account` replaces what is saved on this
 * device, so it works only with the dev account, never a real one (its cloud copy would come back, or be overwritten).
 * `shows` names the screen and the state it reaches; `dev-states.test.tsx` fails if a screen state has none.
 */
type Needs = 'nothing' | 'account' | 'test-account'

interface DevState {
  id: string
  group: DevStateGroup
  label: string
  needs: Needs
  shows: string
  /** Saves what the state needs and says where it opens. */
  open: () => string
}

export const DEV_STATE_GROUPS = ['Sign In', 'Welcome', 'Home', 'Library', 'Course', 'Create', 'Community', 'Problems'] as const
export type DevStateGroup = (typeof DEV_STATE_GROUPS)[number]

/** Course the course states open: Syntax's own, so it is always there. */
export const STATE_COURSE = 'sample-modular-clocks'
const OFFLINE_KEY = 'syntax.dev.offline.v1'

/** Empties this device for the person signed in, and marks the welcome seen, as a real new account would be. */
function fresh(): void {
  clearAllLocalAccountData()
  markWelcomeDone()
}

function withCourses(places?: Readonly<Record<string, Place>>): void {
  fresh()
  saveCourses(places)
}

/** A course being made with an AI: asked, and with the answer pasted when `answered`. */
function draft(answered: boolean): string {
  fresh()
  const made = draftStore.start({ words: 'A short course on clocks that wrap around', who: 'me', length: 'ten-minutes' }, 'claude')
  if (answered) draftStore.save({ ...made, course: realCourses().get(STATE_COURSE)!, changedAt: Date.now() })
  return made.id
}

function createSpacePreset(preset: DevCreatePreset): string {
  fresh()
  resetDevCreateMemory()
  setDevCreatePreset(preset)
  return '/create'
}

const at = (finished: Place['finished']): Readonly<Record<string, Place>> => ({ [STATE_COURSE]: { finished, openedHoursAgo: 1 } })

export const DEV_STATES: readonly DevState[] = [
  { group: 'Sign In', id: 'sign-in', label: 'Sign In', needs: 'nothing', shows: 'sign-in:sign-in', open: () => '/' },
  { group: 'Sign In', id: 'sign-up', label: 'Create Account', needs: 'nothing', shows: 'sign-in:sign-up', open: () => '/' },

  { group: 'Welcome', id: 'welcome', label: 'Welcome', needs: 'account', shows: 'welcome:welcome', open: () => '/welcome?step=welcome' },
  { group: 'Welcome', id: 'starters', label: 'Pick a Few Lessons', needs: 'account', shows: 'welcome:starters', open: () => '/welcome?step=starters' },
  { group: 'Welcome', id: 'all-set', label: "You're All Set", needs: 'account', shows: 'welcome:all-set', open: () => '/welcome?step=all-set' },

  { group: 'Home', id: 'home-new', label: 'New Learner', needs: 'test-account', shows: 'home:empty', open: () => (fresh(), '/') },
  { group: 'Home', id: 'home-returning', label: 'Returning Learner', needs: 'test-account', shows: 'home:ready', open: () => (withCourses(), '/') },
  { group: 'Home', id: 'home-finished', label: 'Every Course Finished', needs: 'test-account', shows: 'home:finished', open: () => (withCourses(at('all')), '/') },

  { group: 'Library', id: 'library-empty', label: 'Empty', needs: 'test-account', shows: 'library:empty', open: () => (fresh(), '/library') },
  { group: 'Library', id: 'library-full', label: 'Full', needs: 'test-account', shows: 'library:full', open: () => (withCourses(), '/library') },

  { group: 'Course', id: 'course-not-added', label: 'Not Added', needs: 'test-account', shows: 'course:not-added', open: () => (fresh(), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-not-started', label: 'Added, Not Started', needs: 'test-account', shows: 'course:not-started', open: () => (withCourses({ [STATE_COURSE]: { finished: 0 } }), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-part-way', label: 'Part Way', needs: 'test-account', shows: 'course:part-way', open: () => (withCourses(at(2)), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-finished', label: 'Finished', needs: 'test-account', shows: 'course:finished', open: () => (withCourses(at('all')), `/course/${STATE_COURSE}`) },
  {
    group: 'Course', id: 'course-turned-off', label: 'Turned Off', needs: 'test-account', shows: 'course:turned-off',
    open: () => (withCourses(at(1)), setSiteExtensionEnabled(STATE_COURSE, false), `/course/${STATE_COURSE}`),
  },
  {
    group: 'Course', id: 'course-no-lessons', label: 'No Lessons Yet', needs: 'test-account', shows: 'course:no-lessons',
    // A course of your own, just begun, as Create makes it before any lesson is written.
    open: () => (fresh(), installSiteExtension({ kind: 'course', id: 'dev-empty-course', name: 'A Course With No Lessons', doc: newCourse('dev-empty-course', 'A Course With No Lessons'), source: 'device' }), '/course/dev-empty-course'),
  },
  { group: 'Course', id: 'lesson', label: 'In a Lesson', needs: 'test-account', shows: 'course:lesson', open: () => (withCourses(at(1)), `/course/${STATE_COURSE}/lesson/${realCourses().get(STATE_COURSE)!.lessons[1]!.id}`) },

  { group: 'Create', id: 'create-start', label: 'No AI Connected', needs: 'test-account', shows: 'create:new', open: () => (fresh(), setDevCreatePreset('none'), '/create') },
  { group: 'Create', id: 'create-connecting', label: 'Connecting AI', needs: 'test-account', shows: 'create:connecting', open: () => createSpacePreset('connecting') },
  { group: 'Create', id: 'create-connected-empty', label: 'Connected, Nothing Made', needs: 'test-account', shows: 'create:connected-empty', open: () => createSpacePreset('connected-empty') },
  { group: 'Create', id: 'create-connected-quiet', label: 'Connected and Quiet', needs: 'test-account', shows: 'create:connected-quiet', open: () => createSpacePreset('connected-quiet') },
  { group: 'Create', id: 'create-working', label: 'AI Working', needs: 'test-account', shows: 'create:working', open: () => createSpacePreset('working') },
  { group: 'Create', id: 'create-stopped', label: 'Stopped Partway', needs: 'test-account', shows: 'create:stopped', open: () => createSpacePreset('stopped') },
  { group: 'Create', id: 'create-offline', label: 'Create Offline', needs: 'test-account', shows: 'create:offline', open: () => createSpacePreset('offline') },
  { group: 'Create', id: 'create-disconnected', label: 'AI Disconnected', needs: 'test-account', shows: 'create:disconnected', open: () => createSpacePreset('disconnected') },
  { group: 'Create', id: 'create-signed-out', label: 'Create Signed Out', needs: 'test-account', shows: 'create:signed-out', open: () => createSpacePreset('signed-out') },
  { group: 'Create', id: 'create-two-ais', label: 'Two AIs Connected', needs: 'test-account', shows: 'create:two-ais', open: () => createSpacePreset('two-ais') },
  { group: 'Create', id: 'create-many-courses', label: '40 Courses', needs: 'test-account', shows: 'create:many-courses', open: () => createSpacePreset('many-courses') },
  { group: 'Create', id: 'create-courses', label: 'Saved Drafts', needs: 'test-account', shows: 'create:courses', open: () => (draft(true), setDevCreatePreset('none'), '/create/courses') },
  { group: 'Create', id: 'create-made', label: 'Course Made', needs: 'test-account', shows: 'create:course', open: () => (setDevCreatePreset('none'), `/create/course/${draft(true)}`) },
  { group: 'Create', id: 'create-no-answer', label: 'Empty Draft', needs: 'test-account', shows: 'create:course-no-answer', open: () => (setDevCreatePreset('none'), `/create/course/${draft(false)}`) },
  { group: 'Create', id: 'create-missing', label: 'Course Not on This Device', needs: 'test-account', shows: 'create:missing', open: () => (fresh(), setDevCreatePreset('none'), '/create/course/no-such-course') },

  { group: 'Community', id: 'community-nothing', label: 'Nothing Added', needs: 'test-account', shows: 'community:nothing-added', open: () => (fresh(), '/settings/community') },
  {
    group: 'Community', id: 'community-everything', label: 'Everything Added', needs: 'test-account', shows: 'community:everything-added',
    open: () => (withCourses(Object.fromEntries([...realCourses().keys()].map(id => [id, { finished: 0 }]))), installOfficialCourseById(UNIT_CIRCLE_STARTER_DOC.id), '/settings/community'),
  },

  { group: 'Problems', id: 'offline', label: 'Offline', needs: 'test-account', shows: 'problems:offline', open: () => (withCourses(), sessionStorage.setItem(OFFLINE_KEY, '1'), '/') },
  { group: 'Problems', id: 'page-missing', label: 'Page Not Found', needs: 'nothing', shows: 'problems:page-missing', open: () => '/no-such-page' },
  { group: 'Problems', id: 'course-missing', label: 'Course Not Found', needs: 'test-account', shows: 'problems:course-missing', open: () => (fresh(), '/course/no-such-course') },
]

export type DevStateId = string

/** On Dev builds, PR previews and local dev only; never on Stable or Beta. */
export function isDevStatesEnabled(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'local'
}

/**
 * The Offline state: this page acts as if the network were gone, until another state is opened. Read when this file
 * loads, before the site first asks whether it is online.
 */
export function applyDevOffline(): void {
  try {
    if (sessionStorage.getItem(OFFLINE_KEY) !== '1') return
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })
    logInfo('dev', 'dev.offline', 'States: acting as if offline. Open any other state to come back.')
  } catch {
    // No session storage: the state does nothing.
  }
}
if (typeof window !== 'undefined') applyDevOffline()

let loadPage = (): void => window.location.reload()

/** Tests replace the page load, which jsdom cannot do. */
export function setDevStateReloadForTest(next: (() => void) | null): void {
  loadPage = next ?? (() => window.location.reload())
}

function go(route: string): void {
  // Also drops a query outside the hash, or a welcome step in it would follow into the next state.
  window.history.replaceState(window.history.state, '', `${window.location.pathname}#${route}`)
  // A fresh page, so no sheet or half-finished screen from the old state is left over.
  loadPage()
}

export async function openDevState(id: DevStateId, signOut: () => Promise<boolean>): Promise<void> {
  const state = DEV_STATES.find(item => item.id === id)
  if (!state) return
  logInfo('dev', 'dev.state_opened', `Opening the ${state.group}: ${state.label} state.`, { id })
  sessionStorage.removeItem(OFFLINE_KEY)
  resetDevCreateMemory()
  setDevCreatePreset(null)
  if (state.shows.startsWith('sign-in:')) {
    sessionStorage.setItem(WELCOME_TAB_STORAGE_KEY, id)
    if (!(await signOut())) return
  }
  go(state.open())
}
