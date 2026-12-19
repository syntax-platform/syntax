import { useSyncExternalStore } from 'react'
import {
  DEMO_CHANGED_EVENT,
  isDemoActive,
  leaveDemo,
  rereadDemoFlag,
  startDemo,
} from '../../account/accountState'
import {
  HOME_RECENCY_EVENT,
  LESSON_ACTIVITY_EVENT,
  SITE_COURSES_EVENT,
  SITE_LIBRARY_LEFT_KEY,
  clearAllDeviceCoursesAndProgress,
} from '../../courses'
import { CLOUD_SYNC_APPLIED_EVENT } from '../sync/clerkSync'
import type { SyntaxChannel } from '../channel'
import { logInfo, logWarn } from '../log'
import { schoolIsOn } from '../schoolSwitch'
import { rehydrateStudentStore, setStudentStateDirect, type StudentState } from '../../student/studentStore'
import { releaseWelcome } from '../../welcome/welcomeStore'
import {
  DEV_ACCOLADES_OPEN_KEY,
  DEV_EMPTY_COURSES_KEY,
  WELCOME_TAB_EVENT,
  WELCOME_TAB_STORAGE_KEY,
  isDevAccoladesOpenFlag,
  isDevEmptyCoursesActive,
  setDevAccoladesOpenFlag,
  setDevEmptyCoursesFlag,
} from './devStateFlags'

export const DEV_ACTIVE_STATE_KEY = 'syntax.dev.active-state.v1'
export const DEV_CUSTOM_STATES_KEY = 'syntax.dev.custom-states.v1'

export type DevStateGroupId = 'account' | 'onboarding-paths' | 'onboarding-steps' | 'app' | 'settings'

export interface DevPreset {
  id: string
  group: DevStateGroupId
  label: string
  shortLabel: string
  description: string
}

export interface DevActiveState {
  id: string
  label: string
  kind: 'preset' | 'custom'
}

export interface DevCustomState {
  id: string
  name: string
  savedAt: number
  route: string
  signedOut: boolean
  welcomeTab: 'sign-in' | 'sign-up' | null
  emptyCourses: boolean
  accoladesOpen: boolean
  storage: Record<string, string>
}

export interface DevStateSnapshot {
  active: DevActiveState | null
  customStates: readonly DevCustomState[]
  accoladesOpen: boolean
  emptyCourses: boolean
}

export const DEV_STATE_GROUPS: ReadonlyArray<{ id: DevStateGroupId; title: string }> = [
  { id: 'account', title: 'Sign In' },
  { id: 'onboarding-paths', title: 'Onboarding Paths' },
  { id: 'onboarding-steps', title: 'Onboarding Steps' },
  { id: 'app', title: 'Home and Modes' },
  { id: 'settings', title: 'Settings and Overlays' },
]

const ALL_PRESETS: readonly DevPreset[] = [
  // Sign In
  {
    id: 'signed-out',
    group: 'account',
    label: 'Signed Out (Sign In)',
    shortLabel: 'Signed Out',
    description: 'Full-screen sign-in gate on the Sign In tab.',
  },
  {
    id: 'sign-up',
    group: 'account',
    label: 'Sign Up',
    shortLabel: 'Sign Up',
    description: 'Full-screen sign-in gate on the Sign Up tab.',
  },

  // Onboarding Paths
  {
    id: 'onboarding-general',
    group: 'onboarding-paths',
    label: 'Onboarding: Plain Visit',
    shortLabel: 'Plain Visit',
    description: 'Start plain-visit onboarding on the unit circle.',
  },
  {
    id: 'onboarding-class-link',
    group: 'onboarding-paths',
    label: "Onboarding: Teacher's Class Link",
    shortLabel: 'Class Link',
    description: 'Arrive via #/join/study-academy/ea-math-10.',
  },
  {
    id: 'onboarding-school',
    group: 'onboarding-paths',
    label: 'Onboarding: School-Wide Link',
    shortLabel: 'School Link',
    description: 'Arrive via #/join/study-academy.',
  },
  {
    id: 'onboarding-friend',
    group: 'onboarding-paths',
    label: "Onboarding: Friend's Link",
    shortLabel: 'Friend Link',
    description: 'Arrive via #/invite/friend-a.',
  },
  {
    id: 'onboarding-expired',
    group: 'onboarding-paths',
    label: 'Onboarding: Expired Link',
    shortLabel: 'Expired Link',
    description: 'Expired invite recovery screen (#/invite/expired).',
  },

  // Onboarding Steps directly
  {
    id: 'onboarding-step-welcome',
    group: 'onboarding-steps',
    label: 'Welcome to Syntax',
    shortLabel: 'Welcome',
    description: 'The first screen after sign-up: Sema, one line, Get Started.',
  },
  {
    id: 'onboarding-step-school-search',
    group: 'onboarding-steps',
    label: 'Find Your School',
    shortLabel: 'Find School',
    description: 'Recommended school search tile and On My Own key.',
  },
  {
    id: 'onboarding-step-circle-join',
    group: 'onboarding-steps',
    label: 'Circle Join',
    shortLabel: 'Circle Join',
    description: 'School crest ring closing around Sema.',
  },
  {
    id: 'onboarding-step-grade',
    group: 'onboarding-steps',
    label: 'Your Grade',
    shortLabel: 'Grade',
    description: 'Pick your grade at The Study Academy.',
  },
  {
    id: 'onboarding-step-classes',
    group: 'onboarding-steps',
    label: 'Your Classes',
    shortLabel: 'Classes',
    description: 'Bright class cards with 56 px teacher faces, nothing preselected.',
  },
  {
    id: 'onboarding-step-starters',
    group: 'onboarding-steps',
    label: 'Pick a Few Lessons',
    shortLabel: 'Starters',
    description: 'Three starter lessons (Unit Circle first, none preselected).',
  },
  {
    id: 'onboarding-step-all-set',
    group: 'onboarding-steps',
    label: 'Official Ending',
    shortLabel: 'Ending',
    description: 'Official seal stamp and live tab bar assembly.',
  },

  // Home and Modes
  {
    id: 'new-account-empty',
    group: 'app',
    label: 'New Account (No Lessons)',
    shortLabel: 'New Account',
    description: 'Empty Home for a new account with zero lessons.',
  },
  {
    id: 'first-visit-home',
    group: 'app',
    label: 'Home Day One (Joined a School)',
    shortLabel: 'Day One',
    description: 'Home right after joining The Study Academy: Your Classes, nothing started yet.',
  },
  {
    id: 'home-with-lessons',
    group: 'app',
    label: 'Home with Lessons',
    shortLabel: 'Home',
    description: 'Home filled with demo lessons and progress.',
  },
  {
    id: 'with-my-school',
    group: 'app',
    label: 'With My School',
    shortLabel: 'With My School',
    description: 'The Study Academy tab with Google Classroom class tiles.',
  },
  {
    id: 'installed-lessons',
    group: 'app',
    label: 'Installed (Bundles)',
    shortLabel: 'Installed',
    description: 'Installed page with Subjects, Bundles, and independent scrolling.',
  },
  {
    id: 'installed-empty',
    group: 'app',
    label: 'Installed Empty',
    shortLabel: 'Installed Empty',
    description: 'Installed page when zero lessons are added yet.',
  },
  {
    id: 'on-my-own',
    group: 'app',
    label: 'On My Own',
    shortLabel: 'On My Own',
    description: 'Solo Library mode without a school tab.',
  },
  {
    id: 'class-stream',
    group: 'app',
    label: 'Class Stream',
    shortLabel: 'Class Stream',
    description: 'Inside Math on the Stream tab.',
  },
  {
    id: 'class-classwork',
    group: 'app',
    label: 'Classwork',
    shortLabel: 'Classwork',
    description: 'Inside Math on the Classwork tab with topics and Archived Work.',
  },

  // Settings and Overlays
  {
    id: 'settings-general',
    group: 'settings',
    label: 'Settings: General',
    shortLabel: 'Settings',
    description: 'Mode, colour, sound, Sema and defaults.',
  },
  {
    id: 'settings-classes',
    group: 'settings',
    label: 'Settings: Classes',
    shortLabel: 'Settings Classes',
    description: 'Manage The Study Academy classes and add new ones.',
  },
  {
    id: 'settings-courses',
    group: 'settings',
    label: 'Settings: Installed',
    shortLabel: 'Installed',
    description: 'Manage installed lessons and tools.',
  },
  {
    id: 'accolades-open',
    group: 'settings',
    label: 'Accolades Open',
    shortLabel: 'Accolades',
    description: 'Collector card carousel open with earned and locked cards.',
  },
]

/** States that only exist while School is on; they are left out of the list while it is put away (DECISIONS N87). */
const SCHOOL_PRESETS = new Set([
  'onboarding-class-link',
  'onboarding-school',
  'onboarding-expired',
  'onboarding-step-school-search',
  'onboarding-step-circle-join',
  'onboarding-step-grade',
  'onboarding-step-classes',
  'with-my-school',
  'class-stream',
  'class-classwork',
  'settings-classes',
])

export const DEV_PRESETS: readonly DevPreset[] = ALL_PRESETS.filter(preset => schoolIsOn() || !SCHOOL_PRESETS.has(preset.id))

const SCHOOL_DEMO_STUDENT: Partial<StudentState> = {
  onboardingDone: true,
  mode: 'school',
  joinedSchoolIds: ['study-academy'],
  gradesBySchool: { 'study-academy': 'Grade 10' },
  joinedClassIds: ['ea-math-10', 'ea-science-10', 'ea-english-10', 'ea-computing-club'],
  pinnedClassIds: [],
  classOverrides: {},
  acknowledgedUpdates: [],
}

const SOLO_DEMO_STUDENT: Partial<StudentState> = {
  onboardingDone: true,
  mode: 'solo',
  joinedSchoolIds: [],
  gradesBySchool: {},
  joinedClassIds: [],
  pinnedClassIds: [],
  classOverrides: {},
  acknowledgedUpdates: [],
}

const ONBOARDING_STUDENT: Partial<StudentState> = {
  onboardingDone: false,
  mode: 'solo',
  joinedSchoolIds: [],
  gradesBySchool: {},
  joinedClassIds: [],
  pinnedClassIds: [],
  classOverrides: {},
  acknowledgedUpdates: [],
}

/** Dev States are available only on Dev builds, PR previews, and local dev; never on Stable. */
export function isDevStatesEnabled(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'local'
}

const listeners = new Set<() => void>()
let cachedSnapshot: DevStateSnapshot | null = null

function readActiveState(): DevActiveState | null {
  try {
    const raw = localStorage.getItem(DEV_ACTIVE_STATE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DevActiveState>
    if (typeof parsed.id === 'string' && typeof parsed.label === 'string' && (parsed.kind === 'preset' || parsed.kind === 'custom')) {
      return { id: parsed.id, label: parsed.label, kind: parsed.kind }
    }
  } catch {
    // ignore
  }
  return null
}

function writeActiveState(next: DevActiveState | null): void {
  try {
    if (next) localStorage.setItem(DEV_ACTIVE_STATE_KEY, JSON.stringify(next))
    else localStorage.removeItem(DEV_ACTIVE_STATE_KEY)
  } catch {
    // ignore
  }
}

function readCustomStates(): DevCustomState[] {
  try {
    const raw = localStorage.getItem(DEV_CUSTOM_STATES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is DevCustomState =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as DevCustomState).id === 'string' &&
        typeof (item as DevCustomState).name === 'string' &&
        typeof (item as DevCustomState).route === 'string' &&
        typeof (item as DevCustomState).storage === 'object',
    )
  } catch {
    return []
  }
}

function writeCustomStates(list: readonly DevCustomState[]): void {
  try {
    localStorage.setItem(DEV_CUSTOM_STATES_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

function emit(): void {
  cachedSnapshot = null
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // Never break store listeners.
    }
  }
}

function broadcastDataRefresh(): void {
  if (typeof window === 'undefined') return
  for (const evt of [
    DEMO_CHANGED_EVENT,
    SITE_COURSES_EVENT,
    LESSON_ACTIVITY_EVENT,
    HOME_RECENCY_EVENT,
    CLOUD_SYNC_APPLIED_EVENT,
  ]) {
    window.dispatchEvent(new CustomEvent(evt))
  }
}

export function getDevStateSnapshot(): DevStateSnapshot {
  if (cachedSnapshot) return cachedSnapshot
  cachedSnapshot = {
    active: readActiveState(),
    customStates: readCustomStates(),
    accoladesOpen: isDevAccoladesOpenFlag(),
    emptyCourses: isDevEmptyCoursesActive(),
  }
  return cachedSnapshot
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const SERVER_SNAPSHOT: DevStateSnapshot = {
  active: null,
  customStates: [],
  accoladesOpen: false,
  emptyCourses: false,
}

export function useDevStateSnapshot(): DevStateSnapshot {
  return useSyncExternalStore(subscribe, getDevStateSnapshot, () => SERVER_SNAPSHOT)
}

export function closeDevAccolades(): void {
  if (!isDevAccoladesOpenFlag()) return
  setDevAccoladesOpenFlag(false)
  emit()
}

function setWelcomeTab(tab: 'sign-in' | 'sign-up'): void {
  try {
    sessionStorage.setItem(WELCOME_TAB_STORAGE_KEY, tab)
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WELCOME_TAB_EVENT, { detail: tab }))
  }
}


/*
 * Switching states. Every switch keeps what was asked in this tab, loads the page once, and
 * applies it at start, before the site first draws (applyPendingDevState). Starting from a fresh
 * page means no screen, sheet or half-finished welcome from the old state can get in the way, so
 * any state can follow any other, in any order.
 */
export const DEV_PENDING_STATE_KEY = 'syntax.dev.pending-state.v1'

export type DevStateRequest =
  | { kind: 'preset'; id: string }
  | { kind: 'custom'; id: string }
  | { kind: 'reset' }

export interface DevStateRequestOptions {
  /** True while a real account is signed in on this device. It is signed out first. */
  signedIn?: boolean
  /** Signs the real account out. May load the page itself. */
  signOut?: () => Promise<void>
}

function defaultReload(): void {
  window.location.reload()
}

let reloadPage: () => void = defaultReload

/** Tests replace the page load, which jsdom cannot do. */
export function setDevStateReloadForTest(next: (() => void) | null): void {
  reloadPage = next ?? defaultReload
}

function isValidRequest(value: unknown): value is DevStateRequest {
  if (!value || typeof value !== 'object') return false
  const req = value as { kind?: unknown; id?: unknown }
  if (req.kind === 'reset') return true
  return (req.kind === 'preset' || req.kind === 'custom') && typeof req.id === 'string'
}

function requestLabel(req: DevStateRequest): string | null {
  if (req.kind === 'reset') return 'Reset Everything'
  if (req.kind === 'preset') return ALL_PRESETS.find(p => p.id === req.id)?.label ?? null
  return readCustomStates().find(item => item.id === req.id)?.name ?? null
}

/**
 * Asks for a state. Returns false when it is unknown or this browser will not keep it;
 * otherwise the page loads again into that state.
 */
export async function requestDevState(req: DevStateRequest, options: DevStateRequestOptions = {}): Promise<boolean> {
  const label = requestLabel(req)
  if (!label) {
    logWarn('dev', 'dev.state_unknown', 'That state is no longer on the list.', { kind: req.kind })
    return false
  }
  try {
    sessionStorage.setItem(DEV_PENDING_STATE_KEY, JSON.stringify(req))
  } catch {
    logWarn('dev', 'dev.state_not_kept', 'This browser would not keep the chosen state.', { kind: req.kind })
    return false
  }
  logInfo('dev', 'dev.state_requested', `Loading the ${label} state.`, { kind: req.kind, signOutFirst: Boolean(options.signedIn) })
  if (options.signedIn && options.signOut) {
    try {
      await options.signOut()
    } catch (err) {
      logWarn('dev', 'dev.state_sign_out_failed', 'Signing out before the switch did not finish.', {
        reason: err instanceof Error ? err.message : String(err),
      })
    }
  }
  reloadPage()
  return true
}

/** Takes the kept request, once. Call before the site first draws. Returns where to go. */
export function applyPendingDevState(channel: SyntaxChannel): string | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(DEV_PENDING_STATE_KEY)
    if (raw !== null) sessionStorage.removeItem(DEV_PENDING_STATE_KEY)
  } catch {
    return null
  }
  if (!raw || !isDevStatesEnabled(channel)) return null
  let req: unknown
  try {
    req = JSON.parse(raw)
  } catch {
    req = null
  }
  if (!isValidRequest(req)) {
    logWarn('dev', 'dev.state_unreadable', 'The kept state could not be read, so nothing changed.')
    return null
  }
  let target: string | null = null
  try {
    if (req.kind === 'preset') target = prepPreset(req.id)
    else if (req.kind === 'custom') target = prepCustom(req.id)
    else target = prepReset()
  } catch (err) {
    logWarn('dev', 'dev.state_failed', 'The chosen state could not be set up.', {
      kind: req.kind,
      reason: err instanceof Error ? err.message : String(err),
    })
    return null
  }
  if (target === null) return null
  try {
    // The old address may carry a query (such as a welcome step) outside the hash; a new
    // state starts without it, or that step would follow into every later state.
    window.history.replaceState(window.history.state, '', `${window.location.pathname}#${target}`)
  } catch {
    window.location.hash = target
  }
  emit()
  return target
}

function prepSignedOut(tab: 'sign-in' | 'sign-up'): void {
  leaveDemo('test')
  releaseWelcome()
  setDevEmptyCoursesFlag(false)
  setWelcomeTab(tab)
}

function ensureDemoActive(): void {
  if (!isDemoActive()) {
    const started = startDemo('dev-default')
    if (!started.ok) throw new Error(`The demo did not start (${started.reason}).`)
  }
  releaseWelcome()
}

function clearLeftLibraryForDemo(): void {
  try {
    localStorage.removeItem(SITE_LIBRARY_LEFT_KEY)
  } catch {
    // ignore
  }
}

function prepPreset(presetId: string): string | null {
  const preset = ALL_PRESETS.find(p => p.id === presetId)
  if (!preset) return null

  setDevAccoladesOpenFlag(false)

  if (presetId === 'signed-out' || presetId === 'sign-up') {
    prepSignedOut(presetId === 'sign-up' ? 'sign-up' : 'sign-in')
    writeActiveState({ id: preset.id, label: preset.shortLabel, kind: 'preset' })
    logInfo('dev', 'dev.state_switched', `Switched to ${preset.label}.`, { presetId })
    return '/'
  }

  ensureDemoActive()
  let target = '/'

  switch (presetId) {
    case 'onboarding-general':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/welcome'
      break
    case 'onboarding-class-link':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/join/study-academy/ea-math-10'
      break
    case 'onboarding-school':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/join/study-academy'
      break
    case 'onboarding-friend':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/invite/friend-a'
      break
    case 'onboarding-expired':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/invite/expired'
      break
    case 'onboarding-step-welcome':
    case 'onboarding-step-school-search':
    case 'onboarding-step-circle-join':
    case 'onboarding-step-grade':
    case 'onboarding-step-classes':
    case 'onboarding-step-starters':
    case 'onboarding-step-all-set': {
      const step = presetId.slice('onboarding-step-'.length)
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = `/welcome?step=${encodeURIComponent(step)}`
      break
    }
    case 'new-account-empty':
    case 'first-visit-home':
      setDevEmptyCoursesFlag(true)
      clearAllDeviceCoursesAndProgress()
      try {
        localStorage.removeItem(SITE_LIBRARY_LEFT_KEY)
        localStorage.removeItem('syntax.lesson-activity.v1')
        localStorage.removeItem('syntax.home.recency.v1')
        localStorage.removeItem('syntax.site.had-course.v1')
      } catch {
        // ignore
      }
      // Day one is the first Home after joining a school (AGREED.md R11); a new account has neither.
      setStudentStateDirect(presetId === 'first-visit-home' ? SCHOOL_DEMO_STUDENT : SOLO_DEMO_STUDENT)
      target = '/'
      break
    case 'installed-lessons':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/library'
      break
    case 'installed-empty':
      setDevEmptyCoursesFlag(true)
      clearAllDeviceCoursesAndProgress()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/library'
      break
    case 'home-with-lessons':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/'
      break
    case 'with-my-school':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/school/study-academy'
      break
    case 'on-my-own':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SOLO_DEMO_STUDENT)
      target = '/library'
      break
    case 'class-stream':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/school/study-academy/class/ea-math-10'
      break
    case 'class-classwork':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/school/study-academy/class/ea-math-10?tab=classwork'
      break
    case 'settings-general':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/settings'
      break
    case 'settings-classes':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/settings/classes'
      break
    case 'settings-courses':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/settings/courses'
      break
    case 'accolades-open':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      setDevAccoladesOpenFlag(true)
      target = '/school/study-academy'
      break
  }

  writeActiveState({ id: preset.id, label: preset.shortLabel, kind: 'preset' })
  broadcastDataRefresh()
  logInfo('dev', 'dev.state_switched', `Switched to ${preset.label}.`, { presetId, target })
  return target
}

const EXCLUDED_SNAPSHOT_KEYS = new Set([DEV_CUSTOM_STATES_KEY, DEV_ACTIVE_STATE_KEY])

function isAppKey(key: string): boolean {
  return key.startsWith('syntax.') || key.startsWith('syntax-flow-added:')
}

function captureAppStorage(): Record<string, string> {
  const snapshot: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || EXCLUDED_SNAPSHOT_KEYS.has(key) || !isAppKey(key)) continue
      const val = localStorage.getItem(key)
      if (val !== null) snapshot[key] = val
    }
  } catch {
    // ignore
  }
  return snapshot
}

/** The route in the address bar, without the leading #. */
export function currentHashRoute(): string {
  if (typeof window === 'undefined') return '/'
  const route = window.location.hash.replace(/^#/, '')
  return route.startsWith('/') ? route : '/'
}

export function saveCustomDevState(name: string, currentRoute: string = currentHashRoute()): DevCustomState | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  const welcomeTabRaw = (() => {
    try {
      const v = sessionStorage.getItem(WELCOME_TAB_STORAGE_KEY)
      return v === 'sign-in' || v === 'sign-up' ? v : null
    } catch {
      return null
    }
  })()

  const record: DevCustomState = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: trimmed,
    savedAt: Date.now(),
    route: currentRoute || '/',
    signedOut: !isDemoActive(),
    welcomeTab: welcomeTabRaw,
    emptyCourses: isDevEmptyCoursesActive(),
    accoladesOpen: isDevAccoladesOpenFlag(),
    storage: captureAppStorage(),
  }

  writeCustomStates([record, ...readCustomStates()])
  writeActiveState({ id: record.id, label: record.name, kind: 'custom' })
  emit()
  logInfo('dev', 'dev.custom_state_saved', `Saved the state "${record.name}".`, {
    id: record.id,
    route: record.route,
  })
  return record
}

function replaceAppStorage(next: Record<string, string>, keep: ReadonlySet<string>): void {
  const toRemove: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (!key || keep.has(key) || !isAppKey(key)) continue
    toRemove.push(key)
  }
  for (const key of toRemove) localStorage.removeItem(key)
  for (const [key, value] of Object.entries(next)) localStorage.setItem(key, value)
}

function prepCustom(id: string): string | null {
  const found = readCustomStates().find(item => item.id === id)
  if (!found) {
    logWarn('dev', 'dev.custom_state_missing', 'That saved state is gone.', { id })
    return null
  }
  replaceAppStorage(found.storage, EXCLUDED_SNAPSHOT_KEYS)
  setDevEmptyCoursesFlag(found.emptyCourses)
  setDevAccoladesOpenFlag(found.accoladesOpen)
  if (found.welcomeTab) setWelcomeTab(found.welcomeTab)
  rereadDemoFlag()
  rehydrateStudentStore()
  releaseWelcome()
  writeActiveState({ id: found.id, label: found.name, kind: 'custom' })
  broadcastDataRefresh()
  logInfo('dev', 'dev.custom_state_loaded', `Loaded the state "${found.name}".`, {
    id: found.id,
    route: found.route,
  })
  return found.signedOut ? '/' : found.route || '/'
}

export function deleteCustomDevState(id: string): boolean {
  const existing = readCustomStates()
  const next = existing.filter(item => item.id !== id)
  if (next.length === existing.length) return false
  writeCustomStates(next)
  const active = readActiveState()
  if (active && active.kind === 'custom' && active.id === id) {
    writeActiveState(null)
  }
  emit()
  logInfo('dev', 'dev.custom_state_deleted', 'Deleted a saved state.', { id })
  return true
}

function prepReset(): string {
  leaveDemo('test')
  replaceAppStorage({}, new Set([DEV_CUSTOM_STATES_KEY]))
  try {
    sessionStorage.removeItem(WELCOME_TAB_STORAGE_KEY)
  } catch {
    // ignore
  }
  rereadDemoFlag()
  rehydrateStudentStore()
  releaseWelcome()
  broadcastDataRefresh()
  logInfo('dev', 'dev.state_reset', 'Reset everything to a first visit.')
  return '/'
}

export function resetDevStateStoreForTest(): void {
  setDevStateReloadForTest(null)
  try {
    localStorage.removeItem(DEV_ACTIVE_STATE_KEY)
    localStorage.removeItem(DEV_CUSTOM_STATES_KEY)
    localStorage.removeItem(DEV_EMPTY_COURSES_KEY)
    localStorage.removeItem(DEV_ACCOLADES_OPEN_KEY)
    sessionStorage.removeItem(DEV_PENDING_STATE_KEY)
  } catch {
    // ignore
  }
  emit()
}
