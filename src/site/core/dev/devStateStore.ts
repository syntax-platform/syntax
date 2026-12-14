import { useSyncExternalStore } from 'react'
import { isClerkActiveHere } from '../../account'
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
import { logInfo } from '../log'
import { rehydrateStudentStore, setStudentStateDirect, type StudentState } from '../../v3/studentStore'
import { enterAfterLoad, releaseWelcome } from '../../welcome/welcomeStore'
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

export const DEV_PRESETS: readonly DevPreset[] = [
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
    label: 'Onboarding: General',
    shortLabel: 'Onboarding',
    description: 'Start the general onboarding flow from Scene 1.',
  },
  {
    id: 'onboarding-school',
    group: 'onboarding-paths',
    label: 'Onboarding: School Link',
    shortLabel: 'School Link',
    description: 'Arrive via #/join/study-academy.',
  },
  {
    id: 'onboarding-friend',
    group: 'onboarding-paths',
    label: 'Onboarding: Friend Link',
    shortLabel: 'Friend Link',
    description: 'Arrive via #/invite/friend-a.',
  },

  // Onboarding Steps directly
  {
    id: 'onboarding-step-scene-1',
    group: 'onboarding-steps',
    label: '1. Welcome Scene 1 (Graph)',
    shortLabel: 'Scene 1',
    description: 'Move It and See draggable graph.',
  },
  {
    id: 'onboarding-step-scene-2',
    group: 'onboarding-steps',
    label: '2. Welcome Scene 2 (Question)',
    shortLabel: 'Scene 2',
    description: 'Work It Out Yourself interactive check.',
  },
  {
    id: 'onboarding-step-scene-3',
    group: 'onboarding-steps',
    label: '3. Welcome Scene 3 (Card)',
    shortLabel: 'Scene 3',
    description: 'Earn Your Cards pixel collector card.',
  },
  {
    id: 'onboarding-step-mode',
    group: 'onboarding-steps',
    label: '4. How Do You Want to Learn',
    shortLabel: 'Choose Mode',
    description: 'With My School vs On My Own mode picker.',
  },
  {
    id: 'onboarding-step-school-search',
    group: 'onboarding-steps',
    label: '5. Join Your School',
    shortLabel: 'Find School',
    description: 'Search and pick your school.',
  },
  {
    id: 'onboarding-step-circle-join',
    group: 'onboarding-steps',
    label: '6. Circle Join',
    shortLabel: 'Circle Join',
    description: 'School mark circle animation around Sema.',
  },
  {
    id: 'onboarding-step-grade',
    group: 'onboarding-steps',
    label: '7. Your Grade',
    shortLabel: 'Grade',
    description: 'Pick your grade at Study Academy.',
  },
  {
    id: 'onboarding-step-classes',
    group: 'onboarding-steps',
    label: '8. Your Classes',
    shortLabel: 'Classes',
    description: 'Tick your Study Academy classes.',
  },
  {
    id: 'onboarding-step-starters',
    group: 'onboarding-steps',
    label: '9. Starter Lessons',
    shortLabel: 'Starters',
    description: 'Start with a few starter lessons or skip.',
  },
  {
    id: 'onboarding-step-all-set',
    group: 'onboarding-steps',
    label: '10. All Set',
    shortLabel: 'All Set',
    description: 'Final confirmation with animated tab bar.',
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
    label: 'First Visit Home',
    shortLabel: 'First Visit',
    description: 'Brand new first-visit Home before any lessons are added.',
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
    description: 'Study Academy tab with Google Classroom class tiles.',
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
    description: 'Manage Study Academy classes and add new ones.',
  },
  {
    id: 'settings-courses',
    group: 'settings',
    label: 'Settings: Courses',
    shortLabel: 'Settings Courses',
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

function navigateFromStateSwitch(
  target: string,
  wasSignedOut: boolean,
  navigate?: (path: string) => void,
): void {
  // When leaving a live Clerk sign-in screen for a non-root route, use enterAfterLoad
  // so Clerk's hash router never intercepts the route change and redirects away.
  if (wasSignedOut && target !== '/' && isClerkActiveHere() && import.meta.env.MODE !== 'test') {
    if (enterAfterLoad(target)) return
  }
  if (navigate) {
    navigate(target)
  } else if (typeof window !== 'undefined') {
    window.location.hash = `#${target}`
  }
}

function ensureDemoActive(): boolean {
  const wasSignedOut = !isDemoActive()
  if (wasSignedOut) {
    startDemo('dev-default')
  }
  releaseWelcome()
  return wasSignedOut
}

function clearLeftLibraryForDemo(): void {
  try {
    localStorage.removeItem(SITE_LIBRARY_LEFT_KEY)
  } catch {
    // ignore
  }
}

export function applyDevPreset(presetId: string, navigate?: (path: string) => void): boolean {
  const preset = DEV_PRESETS.find(p => p.id === presetId)
  if (!preset) return false

  setDevAccoladesOpenFlag(false)

  // Sign-in gate states
  if (presetId === 'signed-out' || presetId === 'sign-up') {
    setDevEmptyCoursesFlag(false)
    setWelcomeTab(presetId === 'sign-up' ? 'sign-up' : 'sign-in')
    leaveDemo('test')
    writeActiveState({ id: preset.id, label: preset.shortLabel, kind: 'preset' })
    emit()
    broadcastDataRefresh()
    if (navigate) navigate('/')
    logInfo('dev', 'dev.state_switched', `Switched dev state to ${preset.label}.`, { presetId })
    return true
  }

  const wasSignedOut = ensureDemoActive()
  let target = '/'

  switch (presetId) {
    case 'onboarding-general':
      setDevEmptyCoursesFlag(false)
      setStudentStateDirect(ONBOARDING_STUDENT)
      target = '/welcome'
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
    case 'onboarding-step-scene-1':
    case 'onboarding-step-scene-2':
    case 'onboarding-step-scene-3':
    case 'onboarding-step-mode':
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
      setStudentStateDirect(
        presetId === 'first-visit-home'
          ? { ...SOLO_DEMO_STUDENT, onboardingDone: true }
          : SOLO_DEMO_STUDENT,
      )
      target = '/'
      break
    case 'installed-lessons':
      setDevEmptyCoursesFlag(false)
      clearLeftLibraryForDemo()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/installed'
      break
    case 'installed-empty':
      setDevEmptyCoursesFlag(true)
      clearAllDeviceCoursesAndProgress()
      setStudentStateDirect(SCHOOL_DEMO_STUDENT)
      target = '/installed'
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
  emit()
  broadcastDataRefresh()
  navigateFromStateSwitch(target, wasSignedOut, navigate)
  logInfo('dev', 'dev.state_switched', `Switched dev state to ${preset.label}.`, { presetId, target })
  return true
}

const EXCLUDED_SNAPSHOT_KEYS = new Set([DEV_CUSTOM_STATES_KEY, DEV_ACTIVE_STATE_KEY])

function captureAppStorage(): Record<string, string> {
  const snapshot: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || EXCLUDED_SNAPSHOT_KEYS.has(key)) continue
      if (key.startsWith('syntax.') || key.startsWith('syntax-flow-added:')) {
        const val = localStorage.getItem(key)
        if (val !== null) snapshot[key] = val
      }
    }
  } catch {
    // ignore
  }
  return snapshot
}

export function saveCustomDevState(name: string, currentRoute: string): DevCustomState | null {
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

  const nextList = [record, ...readCustomStates()]
  writeCustomStates(nextList)
  writeActiveState({ id: record.id, label: record.name, kind: 'custom' })
  emit()
  logInfo('dev', 'dev.custom_state_saved', `Saved custom dev state "${record.name}".`, {
    id: record.id,
    route: record.route,
  })
  return record
}

export function loadCustomDevState(id: string, navigate?: (path: string) => void): boolean {
  const found = readCustomStates().find(item => item.id === id)
  if (!found) return false

  const wasSignedOut = !isDemoActive()

  try {
    const toRemove: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || EXCLUDED_SNAPSHOT_KEYS.has(key)) continue
      if (key.startsWith('syntax.') || key.startsWith('syntax-flow-added:')) {
        toRemove.push(key)
      }
    }
    for (const key of toRemove) localStorage.removeItem(key)
    for (const [key, value] of Object.entries(found.storage)) {
      localStorage.setItem(key, value)
    }
  } catch {
    return false
  }

  setDevEmptyCoursesFlag(found.emptyCourses)
  setDevAccoladesOpenFlag(found.accoladesOpen)
  if (found.welcomeTab) {
    setWelcomeTab(found.welcomeTab)
  }

  rereadDemoFlag()
  rehydrateStudentStore()

  if (!found.signedOut) {
    releaseWelcome()
  }

  writeActiveState({ id: found.id, label: found.name, kind: 'custom' })
  emit()
  broadcastDataRefresh()

  if (!found.signedOut) {
    navigateFromStateSwitch(found.route || '/', wasSignedOut, navigate)
  } else if (navigate) {
    navigate('/')
  }

  logInfo('dev', 'dev.custom_state_loaded', `Loaded custom dev state "${found.name}".`, {
    id: found.id,
    route: found.route,
  })
  return true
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
  logInfo('dev', 'dev.custom_state_deleted', 'Deleted a saved custom dev state.', { id })
  return true
}

export function resetEverythingDevState(navigate?: (path: string) => void): void {
  leaveDemo('test')
  try {
    const toRemove: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || key === DEV_CUSTOM_STATES_KEY) continue
      if (key.startsWith('syntax.') || key.startsWith('syntax-flow-added:')) {
        toRemove.push(key)
      }
    }
    for (const key of toRemove) localStorage.removeItem(key)
    localStorage.removeItem(DEV_ACTIVE_STATE_KEY)
    localStorage.removeItem(DEV_EMPTY_COURSES_KEY)
    localStorage.removeItem(DEV_ACCOLADES_OPEN_KEY)
    sessionStorage.removeItem(WELCOME_TAB_STORAGE_KEY)
  } catch {
    // ignore
  }

  rereadDemoFlag()
  rehydrateStudentStore()
  setWelcomeTab('sign-in')
  emit()
  broadcastDataRefresh()
  if (navigate) navigate('/')
  logInfo('dev', 'dev.state_reset', 'Reset all Syntax state to defaults.')
}

export function resetDevStateStoreForTest(): void {
  try {
    localStorage.removeItem(DEV_ACTIVE_STATE_KEY)
    localStorage.removeItem(DEV_CUSTOM_STATES_KEY)
    localStorage.removeItem(DEV_EMPTY_COURSES_KEY)
    localStorage.removeItem(DEV_ACCOLADES_OPEN_KEY)
  } catch {
    // ignore
  }
  emit()
}
