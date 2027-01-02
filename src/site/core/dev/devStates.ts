import { logInfo, logWarn } from '../log'
import { keepSignedIn, startNewDevAccount } from '../auth/devAccount'
import { chooseDevHome, inDevHome, usingRealAccount } from './devHome'
import { OFFLINE_KEY } from './devHomeKeys'
import { newCourse } from '@syntax-platform/course'
import { saveCourse, setCourseEnabled } from '../../courses'
import { installOfficialCourseById, UNIT_CIRCLE_STARTER_DOC } from '../../courses/installCourse'
import { draftStore } from '../../create/drafts'
import { resetDevCreateMemory, setDevCreatePreset, type DevCreatePreset } from './devCreatePresets'
import { realCourses } from '../../courses/realCourses'
import { WELCOME_TAB_STORAGE_KEY } from '../../welcome/welcomeTab'
import { changeDoor } from './page/devDoor'
import { devPlace } from './page/devPlace'
import { keepDevPresses, type DevPress } from './devPresses'
import { saveCourses, saveJustMadeCourse, saveEveryStage, saveLongLibrary, saveOwnCourses, THREE_COURSES, type Place } from './savedWork'
import { WHATS_NEW_SEEN_KEY } from '../../whatsNew/whatsNewState'
import { saveLessonOf, types } from '../../pages/DevPartsPage'
import { skipIntroOnNextLoad } from '../../welcome/welcomeIntro'

/**
 * Every state a builder needs to see, each one real: it signs out, or empties this device and saves Syntax's own
 * courses at chosen places the way using the app would, then opens the screen on a fresh page. Nothing is pretend, so
 * what a state shows is what a person in that place sees.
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

export const DEV_STATE_GROUPS = ['Sign In', 'Home', 'Library', 'Course', 'Lessons', 'Create', 'What\'s New', 'Problems'] as const
export type DevStateGroup = (typeof DEV_STATE_GROUPS)[number]

/** Course the course states open: Syntax's own, so it is always there. */
const STATE_COURSE = 'sample-modular-clocks'

/** A new dev account with nothing in it. */
function fresh(): void {
  startNewDevAccount()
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

/** Comes back after 1.0.0's first Betas, so What's New has something to say. */
function afterUpdates(): string {
  withCourses()
  localStorage.setItem(WHATS_NEW_SEEN_KEY, 'v0.2.42')
  return '/library'
}

/** Create before anything is connected or made. */
const beginning = (path = '/create') => (): string => {
  fresh()
  setDevCreatePreset('none')
  return path
}

/** Create with Claude connected. */
const making = (path = '/create') => (): string => {
  createSpacePreset('connected-quiet')
  return path
}

/** Presses that reach a part of Create (devPresses.ts). */
/** The first course is published, the second is Only You (devCreatePresets.ts). */
const TO_PUBLISHED = ['[data-testid="space-banner"] [data-testid^="space-course-card-"]']
const TO_ONLY_YOU = ['[data-testid="space-course-grid"] > li:nth-child(1) [data-testid^="space-course-card-"]']

/**
 * The parts of Create. Each is a state of its own, opened at its address and, where it has none, reached by pressing
 * through the real app (`dev-state-switcher.test.tsx` checks every one).
 *
 * Two are left out because pressing cannot reach them: the Connect steps after the browser refused to copy (the address
 * shown selected below, covered by `create-start.test.tsx`), and Publish while it is still on its way to the server
 * (it lasts as long as one call).
 */
export const CREATE_PARTS = [
  'make', 'choose-ai', 'claude', 'claude-code', 'chatgpt', 'gemini',
  'course', 'course-menu', 'publish', 'published', 'unpublish', 'rename', 'remove', 'removed', 'edit-words',
  'your-ai', 'disconnect', 'address', 'connect-tab',
] as const
export type CreatePart = (typeof CREATE_PARTS)[number]

const part = (id: CreatePart, label: string, open: () => string, presses?: readonly DevPress[]): DevState => ({
  group: 'Create',
  id: `create-part-${id}`,
  label,
  shows: `create-part:${id}`,
  open,
  presses,
})

const LESSON_TYPES = types()

export const DEV_STATES: readonly DevState[] = [
  { group: 'Sign In', id: 'sign-in', label: 'Sign In', shows: 'sign-in:sign-in', open: () => '/' },
  { group: 'Sign In', id: 'sign-up', label: 'Create Account', shows: 'sign-in:sign-up', open: () => '/' },

  { group: 'Home', id: 'home-new', label: 'New Learner', shows: 'home:empty', open: () => (fresh(), '/') },
  { group: 'Home', id: 'home-returning', label: 'Returning Learner', shows: 'home:ready', open: () => (withCourses(), '/') },
  { group: 'Home', id: 'home-finished', label: 'Every Course Finished', shows: 'home:finished', open: () => (withCourses(at('all')), '/') },

  { group: 'Library', id: 'library-empty', label: 'Empty', shows: 'library:empty', open: () => (fresh(), '/library') },
  { group: 'Library', id: 'library-one', label: 'One Course', shows: 'library:one', open: () => (fresh(), saveOwnCourses(1, false), '/library') },
  { group: 'Library', id: 'library-few', label: 'A Few, One Just Made', shows: 'library:few', open: () => (withCourses(THREE_COURSES), saveJustMadeCourse(), '/library') },
  { group: 'Library', id: 'library-stages', label: 'Every Section', shows: 'library:stages', open: () => (fresh(), saveEveryStage(), '/library') },
  { group: 'Library', id: 'library-full', label: 'Full', shows: 'library:full', open: () => (withCourses(), '/library') },
  { group: 'Library', id: 'library-long', label: 'Long (28 Courses)', shows: 'library:long', open: () => (fresh(), saveLongLibrary(), '/library') },
  { group: 'Library', id: 'library-twelve', label: 'Yours (12 Courses)', shows: 'library:twelve', open: () => (fresh(), saveOwnCourses(11), '/library') },
  { group: 'Library', id: 'library-sixty', label: 'Very Long (60 Courses)', shows: 'library:sixty', open: () => (fresh(), saveLongLibrary(), saveOwnCourses(32), '/library') },
  { group: 'Library', id: 'library-two-hundred', label: 'Two Hundred Courses', shows: 'library:two-hundred', open: () => (fresh(), saveOwnCourses(200), '/library') },

  { group: 'Course', id: 'course-not-added', label: 'Not Added', shows: 'course:not-added', open: () => (fresh(), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-maker', label: 'Its Maker\'s Profile', shows: 'course:maker', open: () => (fresh(), `/course/${STATE_COURSE}`), presses: ['maker-name'] },
  { group: 'Course', id: 'course-not-started', label: 'Added, Not Started', shows: 'course:not-started', open: () => (withCourses({ [STATE_COURSE]: { finished: 0 } }), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-part-way', label: 'Part Way', shows: 'course:part-way', open: () => (withCourses(at(2)), `/course/${STATE_COURSE}`) },
  { group: 'Course', id: 'course-finished', label: 'Finished', shows: 'course:finished', open: () => (withCourses(at('all')), `/course/${STATE_COURSE}`) },
  {
    group: 'Course', id: 'course-turned-off', label: 'Turned Off', shows: 'course:turned-off',
    open: () => (withCourses(at(1)), setCourseEnabled(STATE_COURSE, false), `/course/${STATE_COURSE}`),
  },
  {
    group: 'Course', id: 'course-no-lessons', label: 'No Lessons Yet', shows: 'course:no-lessons',
    // A course of your own, just begun, as Create makes it before any lesson is written.
    open: () => (fresh(), saveCourse({ id: 'dev-empty-course', name: 'A Course With No Lessons', doc: newCourse('dev-empty-course', 'A Course With No Lessons'), source: 'device' }), '/course/dev-empty-course'),
  },
  { group: 'Course', id: 'lesson', label: 'In a Lesson', shows: 'course:lesson', open: () => (withCourses(at(1)), `/course/${STATE_COURSE}/lesson/${realCourses().get(STATE_COURSE)!.lessons[1]!.id}`) },

  // Every type of question, each open in a lesson as a learner meets it.
  ...LESSON_TYPES.map((type): DevState => ({
    group: 'Lessons', id: `lesson-type-${type.id}`, label: type.name, shows: 'lessons:type',
    open: () => (fresh(), saveLessonOf(LESSON_TYPES, type) ?? '/library'),
  })),

  part('make', 'First Time', beginning()),
  part('choose-ai', 'Choose Your AI', beginning('/create/connect')),
  part('claude', 'Claude Steps', beginning('/create/connect/claude')),
  part('claude-code', 'Claude Code Steps', beginning('/create/connect/claude-code')),
  part('chatgpt', 'ChatGPT Steps', beginning('/create/connect/chatgpt')),
  part('gemini', 'Gemini Steps', beginning('/create/connect/gemini')),
  part('course', 'A Course of Yours', making(), TO_ONLY_YOU),
  part('course-menu', 'Course: More Menu', making(), [...TO_ONLY_YOU, 'space-course-more']),
  part('publish', 'Course: Publish', making(), [...TO_ONLY_YOU, 'space-course-publish']),
  part('published', 'Course: Published', making(), [...TO_ONLY_YOU, 'space-course-publish', 'space-publish-confirm']),
  part('unpublish', 'Course: Unpublish', making(), [...TO_PUBLISHED, 'space-course-more', 'space-course-unpublish']),
  part('rename', 'Course: Rename', making(), [...TO_ONLY_YOU, 'space-course-more', 'space-course-rename']),
  part('remove', 'Course: Remove', making(), [...TO_ONLY_YOU, 'space-course-more', 'space-course-remove']),
  part('removed', 'Course: Removed, With Undo', making(), [...TO_ONLY_YOU, 'space-course-more', 'space-course-remove', 'space-remove-dialog-confirm']),
  part('edit-words', 'Course: Edit Words', making(), [...TO_ONLY_YOU, 'space-course-edit']),
  part('your-ai', 'Your AI', making('/create/ai')),
  part('disconnect', 'Your AI: Disconnect', making('/create/ai'), ['[data-testid^="space-disconnect-"]']),
  part('address', 'Your AI: Show Address', making('/create/ai'), ['space-show-address']),
  part('connect-tab', 'Connect Tab, Claude Chosen', making('/create/connect/claude')),
  { group: 'Create', id: 'create-connecting', label: 'Connecting AI', shows: 'create:connecting', open: () => createSpacePreset('connecting') },
  { group: 'Create', id: 'create-connected-empty', label: 'Connected, Nothing Made', shows: 'create:connected-empty', open: () => createSpacePreset('connected-empty') },
  { group: 'Create', id: 'create-connected-quiet', label: 'Connected and Quiet', shows: 'create:connected-quiet', open: () => createSpacePreset('connected-quiet') },
  { group: 'Create', id: 'create-offline', label: 'Create Offline', shows: 'create:offline', open: () => createSpacePreset('offline') },
  { group: 'Create', id: 'create-disconnected', label: 'AI Disconnected', shows: 'create:disconnected', open: () => createSpacePreset('disconnected') },
  { group: 'Create', id: 'create-two-ais', label: 'Two AIs Connected', shows: 'create:two-ais', open: () => createSpacePreset('two-ais') },
  { group: 'Create', id: 'create-idle', label: 'AI Idle (After 10 Seconds)', shows: 'create:idle', open: () => createSpacePreset('idle') },
  { group: 'Create', id: 'create-many-courses', label: '40 Courses', shows: 'create:many-courses', open: () => createSpacePreset('many-courses') },
  { group: 'Create', id: 'create-courses', label: 'Saved Drafts', shows: 'create:courses', open: () => (draft(true), setDevCreatePreset('none'), '/create/courses') },
  { group: 'Create', id: 'create-made', label: 'Course Made', shows: 'create:course', open: () => (setDevCreatePreset('none'), `/create/course/${draft(true)}`) },
  { group: 'Create', id: 'create-no-answer', label: 'Empty Draft', shows: 'create:course-no-answer', open: () => (setDevCreatePreset('none'), `/create/course/${draft(false)}`) },
  { group: 'Create', id: 'create-missing', label: 'Course Not on This Device', shows: 'create:missing', open: () => (fresh(), setDevCreatePreset('none'), '/create/course/no-such-course') },

  { group: 'What\'s New', id: 'whats-new', label: 'After an Update', shows: 'whats-new:window', open: afterUpdates },
  { group: 'What\'s New', id: 'whats-new-maker', label: 'Who Made the Update', shows: 'whats-new:maker', open: afterUpdates, presses: ['[data-testid="whats-new"] [data-testid="maker-name"]'] },

  { group: 'Problems', id: 'offline', label: 'Offline', shows: 'problems:offline', open: () => (withCourses(), sessionStorage.setItem(OFFLINE_KEY, '1'), '/') },
  { group: 'Problems', id: 'page-missing', label: 'Page Not Found', shows: 'problems:page-missing', open: () => '/no-such-page' },
  { group: 'Problems', id: 'course-missing', label: 'Course Not Found', shows: 'problems:course-missing', open: () => (fresh(), '/course/no-such-course') },
]

export type DevStateId = string

/** `back`: the page it is opened from stays one step behind it. */
type LoadPage = (route: string, back: boolean) => void
const loadFresh: LoadPage = (route, back) => window.location[back ? 'assign' : 'replace'](route)
let loadPage = loadFresh

/** Tests replace the page load, which jsdom cannot do. */
export function setDevStateReloadForTest(next: LoadPage | null): void {
  loadPage = next ?? loadFresh
}

export async function openDevState(id: DevStateId, signOut: () => Promise<boolean>): Promise<void> {
  const state = DEV_STATES.find(item => item.id === id)
  if (!state) {
    logWarn('dev', 'dev.state_unknown', `There is no state "${id}". They are: ${DEV_STATES.map(item => item.id).join(', ')}.`, { id })
    return
  }
  if (usingRealAccount()) {
    // Nothing is saved or signed out here: this page still has the real account's storage. The next one has Dev's.
    chooseDevHome(id)
    return loadPage(window.location.pathname, false)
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
  const fromDev = devPlace(window.location.pathname) !== null
  changeDoor({ state: { id, name: `${state.group}, ${state.label}` } })
  skipIntroOnNextLoad()
  // A fresh page, so no sheet or half-finished screen from the old state is left over.
  loadPage(route, fromDev)
}
