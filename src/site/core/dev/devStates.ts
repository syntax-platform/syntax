import { logInfo } from '../log'
import { keepSignedIn, startNewDevAccount } from '../auth/devAccount'
import { chooseDevHome, inDevHome, usingRealAccount } from './devHome'
import { OFFLINE_KEY } from './devHomeKeys'
import { newCourse } from '@syntax-platform/course'
import { installSiteExtension, setSiteExtensionEnabled } from '../../courses'
import { installOfficialCourseById, UNIT_CIRCLE_STARTER_DOC } from '../../courses/installCourse'
import { draftStore } from '../../create/drafts'
import { resetDevCreateMemory, setDevCreatePreset, type DevCreatePreset } from './devCreatePresets'
import { realCourses } from '../../courses/realCourses'
import { markWelcomeDone } from '../../welcome/welcomeDone'
import { WELCOME_TAB_STORAGE_KEY } from '../../welcome/welcomeTab'
import { setDevStateOpened } from './devStatesMenu'
import { keepDevPresses, type DevPress } from './devPresses'
import { saveCourses, saveJustMadeCourse, saveLongLibrary, THREE_COURSES, type Place } from './savedWork'
import { skipIntroOnNextLoad } from '../../welcome/welcomeIntro'

/**
 * Every state a builder needs to see, each one real: it signs out, or empties this device and saves Syntax's own
 * courses at chosen places the way using the app would, then opens the screen on a fresh page. Nothing is pretend, so
 * what a state shows is what a person in that place sees (plan/blueprints/simpler-core.md, section 7).
 *
 * They work on every Dev page, because Dev has an account and saved data of its own (devHomeScript.ts): a state starts
 * a new dev account and fills it. Asked for while a real account is in use, it goes back to Dev's own home first.
 * `shows` names the screen and the state it reaches; `dev-states.test.tsx` fails if a screen state has none.
 */
interface DevState {
  id: string
  group: DevStateGroup
  label: string
  shows: string
  /** Saves what the state needs and says where it opens. */
  open: () => string
  /** For a pop-up, which has no address: what to press once the page is open, in order (devPresses.ts). */
  presses?: readonly DevPress[]
}

export const DEV_STATE_GROUPS = ['Sign In', 'Welcome', 'Home', 'Library', 'Course', 'Create', 'Community', 'Problems'] as const
export type DevStateGroup = (typeof DEV_STATE_GROUPS)[number]

/** Course the course states open: Syntax's own, so it is always there. */
export const STATE_COURSE = 'sample-modular-clocks'

/** A new dev account with nothing in it, and the welcome seen, as a real new account would be. */
function fresh(): void {
  startNewDevAccount()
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

/** Home with no AI connected, where the Create pop-up opens. */
function popupHome(): string {
  fresh()
  setDevCreatePreset('none')
  return '/'
}

/** Home with Claude connected, so Create opens as Syntax Create over it: a layer on a desk, a sheet on a phone. */
function connectedHome(): string {
  createSpacePreset('connected-quiet')
  return '/'
}

/** Presses that reach a pop-up or a part of Syntax Create (devPresses.ts). */
const TO_ROUTE = ['@create', 'create-next']
const TO_AI_TAB = ['@create', '[data-testid="create-space-tabs"] [data-choice="ai"]']
/** The first course is published, the second is Only You (devCreatePresets.ts). */
const TO_PUBLISHED = ['@create', '[data-testid="space-course-grid"] > li:nth-child(1) [data-testid^="space-course-card-"]']
const TO_ONLY_YOU = ['@create', '[data-testid="space-course-grid"] > li:nth-child(2) [data-testid^="space-course-card-"]']

/**
 * The pop-ups and parts of Create that have no address of their own. Each is a state of its own, reached by pressing
 * through the real app (`dev-state-switcher.test.tsx` checks every one).
 *
 * Two are left out because pressing cannot reach them: the Connect steps after the browser refused to copy (the address
 * shown selected below, covered by `create-start.test.tsx`), and Publish while it is still on its way to the server
 * (it lasts as long as one call).
 */
export const CREATE_POPUP_STATES = [
  'make', 'choose-ai', 'claude', 'chatgpt', 'gemini', 'copy-menu',
  'space', 'course', 'course-menu', 'publish', 'published', 'unpublish', 'rename', 'remove', 'removed', 'edit-words',
  'your-ai', 'disconnect', 'address', 'connect-tab',
] as const
export type CreatePopupState = (typeof CREATE_POPUP_STATES)[number]

const popup = (id: CreatePopupState, label: string, open: () => string, presses: readonly DevPress[]): DevState => ({
  group: 'Create',
  id: `create-popup-${id}`,
  label,
  shows: `create-popup:${id}`,
  open,
  presses,
})

export const DEV_STATES: readonly DevState[] = [
  { group: 'Sign In', id: 'sign-in', label: 'Sign In', shows: 'sign-in:sign-in', open: () => '/' },
  { group: 'Sign In', id: 'sign-up', label: 'Create Account', shows: 'sign-in:sign-up', open: () => '/' },

  { group: 'Welcome', id: 'welcome', label: 'Welcome', shows: 'welcome:welcome', open: () => '/welcome?step=welcome' },
  { group: 'Welcome', id: 'starters', label: 'Pick a Few Lessons', shows: 'welcome:starters', open: () => '/welcome?step=starters' },
  { group: 'Welcome', id: 'all-set', label: "You're All Set", shows: 'welcome:all-set', open: () => '/welcome?step=all-set' },

  { group: 'Home', id: 'home-new', label: 'New Learner', shows: 'home:empty', open: () => (fresh(), '/') },
  { group: 'Home', id: 'home-returning', label: 'Returning Learner', shows: 'home:ready', open: () => (withCourses(), '/') },
  { group: 'Home', id: 'home-finished', label: 'Every Course Finished', shows: 'home:finished', open: () => (withCourses(at('all')), '/') },

  { group: 'Library', id: 'library-empty', label: 'Empty', shows: 'library:empty', open: () => (fresh(), '/library') },
  { group: 'Library', id: 'library-few', label: 'A Few, One Just Made', shows: 'library:few', open: () => (withCourses(THREE_COURSES), saveJustMadeCourse(), '/library') },
  { group: 'Library', id: 'library-full', label: 'Full', shows: 'library:full', open: () => (withCourses(), '/library') },
  { group: 'Library', id: 'library-long', label: 'Long (28 Courses)', shows: 'library:long', open: () => (fresh(), saveLongLibrary(), '/library') },

  { group: 'Course', id: 'course-not-added', label: 'Not Added', shows: 'course:not-added', open: () => (fresh(), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-not-started', label: 'Added, Not Started', shows: 'course:not-started', open: () => (withCourses({ [STATE_COURSE]: { finished: 0 } }), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-part-way', label: 'Part Way', shows: 'course:part-way', open: () => (withCourses(at(2)), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-finished', label: 'Finished', shows: 'course:finished', open: () => (withCourses(at('all')), `/course/${STATE_COURSE}`) },
  {
    group: 'Course', id: 'course-turned-off', label: 'Turned Off', shows: 'course:turned-off',
    open: () => (withCourses(at(1)), setSiteExtensionEnabled(STATE_COURSE, false), `/course/${STATE_COURSE}`),
  },
  {
    group: 'Course', id: 'course-no-lessons', label: 'No Lessons Yet', shows: 'course:no-lessons',
    // A course of your own, just begun, as Create makes it before any lesson is written.
    open: () => (fresh(), installSiteExtension({ kind: 'course', id: 'dev-empty-course', name: 'A Course With No Lessons', doc: newCourse('dev-empty-course', 'A Course With No Lessons'), source: 'device' }), '/course/dev-empty-course'),
  },
  { group: 'Course', id: 'lesson', label: 'In a Lesson', shows: 'course:lesson', open: () => (withCourses(at(1)), `/course/${STATE_COURSE}/lesson/${realCourses().get(STATE_COURSE)!.lessons[1]!.id}`) },

  popup('make', 'Pop-Up: Make Your Own Course', popupHome, ['@create']),
  popup('choose-ai', 'Pop-Up: Choose Your AI', popupHome, TO_ROUTE),
  popup('claude', 'Pop-Up: Claude Steps', popupHome, [...TO_ROUTE, 'create-ai-claude']),
  popup('chatgpt', 'Pop-Up: ChatGPT Steps', popupHome, [...TO_ROUTE, 'create-ai-chatgpt']),
  popup('gemini', 'Pop-Up: Gemini Steps', popupHome, [...TO_ROUTE, 'create-ai-gemini']),
  popup('copy-menu', 'Pop-Up: Copy MCP URL Menu', popupHome, [...TO_ROUTE, 'create-ai-claude', 'create-ai-more']),
  popup('space', 'Create Opened Over Home', connectedHome, ['@create']),
  popup('course', 'A Course of Yours', connectedHome, TO_ONLY_YOU),
  popup('course-menu', 'Course: More Menu', connectedHome, [...TO_ONLY_YOU, 'space-course-more']),
  popup('publish', 'Course: Publish', connectedHome, [...TO_ONLY_YOU, 'space-course-publish']),
  popup('published', 'Course: Published', connectedHome, [...TO_ONLY_YOU, 'space-course-publish', 'space-publish-confirm']),
  popup('unpublish', 'Course: Unpublish', connectedHome, [...TO_PUBLISHED, 'space-course-more', 'space-course-unpublish']),
  popup('rename', 'Course: Rename', connectedHome, [...TO_ONLY_YOU, 'space-course-more', 'space-course-rename']),
  popup('remove', 'Course: Remove', connectedHome, [...TO_ONLY_YOU, 'space-course-more', 'space-course-remove']),
  popup('removed', 'Course: Removed, With Undo', connectedHome, [...TO_ONLY_YOU, 'space-course-more', 'space-course-remove', 'space-remove-dialog-confirm']),
  popup('edit-words', 'Course: Edit Words', connectedHome, [...TO_ONLY_YOU, 'space-course-edit']),
  popup('your-ai', 'Your AI', connectedHome, TO_AI_TAB),
  popup('disconnect', 'Your AI: Disconnect', connectedHome, [...TO_AI_TAB, '[data-testid^="space-disconnect-"]']),
  popup('address', 'Your AI: Show Address', connectedHome, [...TO_AI_TAB, 'space-show-address']),
  popup('connect-tab', 'Connect Tab, Claude Chosen', connectedHome, ['@create', '[data-testid="create-space-tabs"] [data-choice="connect"]', 'create-ai-claude']),
  { group: 'Create', id: 'create-connecting', label: 'Connecting AI', shows: 'create:connecting', open: () => createSpacePreset('connecting') },
  { group: 'Create', id: 'create-connected-empty', label: 'Connected, Nothing Made', shows: 'create:connected-empty', open: () => createSpacePreset('connected-empty') },
  { group: 'Create', id: 'create-connected-quiet', label: 'Connected and Quiet', shows: 'create:connected-quiet', open: () => createSpacePreset('connected-quiet') },
  { group: 'Create', id: 'create-offline', label: 'Create Offline', shows: 'create:offline', open: () => createSpacePreset('offline') },
  { group: 'Create', id: 'create-disconnected', label: 'AI Disconnected', shows: 'create:disconnected', open: () => createSpacePreset('disconnected') },
  { group: 'Create', id: 'create-signed-out', label: 'Create Signed Out', shows: 'create:signed-out', open: () => createSpacePreset('signed-out') },
  { group: 'Create', id: 'create-two-ais', label: 'Two AIs Connected', shows: 'create:two-ais', open: () => createSpacePreset('two-ais') },
  { group: 'Create', id: 'create-ai-removed', label: 'AI Removed After It Stopped Working', shows: 'create:ai-removed', open: () => createSpacePreset('ai-removed') },
  { group: 'Create', id: 'create-idle', label: 'AI Idle (After 10 Seconds)', shows: 'create:idle', open: () => createSpacePreset('idle') },
  { group: 'Create', id: 'create-many-courses', label: '40 Courses', shows: 'create:many-courses', open: () => createSpacePreset('many-courses') },
  { group: 'Create', id: 'create-courses', label: 'Saved Drafts', shows: 'create:courses', open: () => (draft(true), setDevCreatePreset('none'), '/create/courses') },
  { group: 'Create', id: 'create-made', label: 'Course Made', shows: 'create:course', open: () => (setDevCreatePreset('none'), `/create/course/${draft(true)}`) },
  { group: 'Create', id: 'create-no-answer', label: 'Empty Draft', shows: 'create:course-no-answer', open: () => (setDevCreatePreset('none'), `/create/course/${draft(false)}`) },
  { group: 'Create', id: 'create-missing', label: 'Course Not on This Device', shows: 'create:missing', open: () => (fresh(), setDevCreatePreset('none'), '/create/course/no-such-course') },

  { group: 'Community', id: 'community-nothing', label: 'Nothing Added', shows: 'community:nothing-added', open: () => (fresh(), '/settings/community') },
  {
    group: 'Community', id: 'community-everything', label: 'Everything Added', shows: 'community:everything-added',
    open: () => (withCourses(Object.fromEntries([...realCourses().keys()].map(id => [id, { finished: 0 }]))), installOfficialCourseById(UNIT_CIRCLE_STARTER_DOC.id), '/settings/community'),
  },

  { group: 'Problems', id: 'offline', label: 'Offline', shows: 'problems:offline', open: () => (withCourses(), sessionStorage.setItem(OFFLINE_KEY, '1'), '/') },
  { group: 'Problems', id: 'page-missing', label: 'Page Not Found', shows: 'problems:page-missing', open: () => '/no-such-page' },
  { group: 'Problems', id: 'course-missing', label: 'Course Not Found', shows: 'problems:course-missing', open: () => (fresh(), '/course/no-such-course') },
]

export type DevStateId = string

let loadPage = (): void => window.location.reload()

/** Tests replace the page load, which jsdom cannot do. */
export function setDevStateReloadForTest(next: (() => void) | null): void {
  loadPage = next ?? (() => window.location.reload())
}

function go(route: string): void {
  // Also drops a query outside the hash, or a welcome step in it would follow into the next state.
  window.history.replaceState(window.history.state, '', `${window.location.pathname}#${route}`)
  skipIntroOnNextLoad()
  // A fresh page, so no sheet or half-finished screen from the old state is left over.
  loadPage()
}

export async function openDevState(id: DevStateId, signOut: () => Promise<boolean>): Promise<void> {
  const state = DEV_STATES.find(item => item.id === id)
  if (!state) return
  if (usingRealAccount()) {
    // Nothing is saved or signed out here: this page still has the real account's storage. The next one has Dev's.
    chooseDevHome(id)
    return loadPage()
  }
  if (!inDevHome()) return
  logInfo('dev', 'dev.state_opened', `Opening the ${state.group}: ${state.label} state.`, { id })
  sessionStorage.removeItem(OFFLINE_KEY)
  resetDevCreateMemory()
  setDevCreatePreset(null)
  if (state.shows.startsWith('sign-in:')) {
    sessionStorage.setItem(WELCOME_TAB_STORAGE_KEY, id)
    if (!(await signOut())) return
  } else keepSignedIn(true)
  const route = state.open()
  keepDevPresses(state.presses)
  setDevStateOpened(id)
  go(route)
}
