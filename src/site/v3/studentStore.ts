import { useSyncExternalStore } from 'react'
import { schoolIsOn } from '../core/schoolSwitch'
import { DEMO_CLASSES, getDemoClass, getDemoSchool, RENAMED_SCHOOL_IDS, type DemoClass, type DemoSchool } from './demoData'

export type StudentMode = 'school' | 'solo'

export interface ClassOverride {
  teacherId?: string
  grade?: string
}

export interface StudentState {
  onboardingDone: boolean
  mode: StudentMode
  joinedSchoolIds: readonly string[]
  gradesBySchool: Readonly<Record<string, string>>
  /** Preserves the order in which classes were added; pockets never reorder themselves. */
  joinedClassIds: readonly string[]
  pinnedClassIds: readonly string[]
  classOverrides: Readonly<Record<string, ClassOverride>>
  acknowledgedUpdates: readonly string[]
}

export const STUDENT_STORAGE_KEY = 'syntax.v3.student.v1'

const DEFAULT_STATE: StudentState = {
  onboardingDone: false,
  mode: 'solo',
  joinedSchoolIds: [],
  gradesBySchool: {},
  joinedClassIds: [],
  pinnedClassIds: [],
  classOverrides: {},
  acknowledgedUpdates: [],
}

function readStored(): StudentState {
  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY)
    if (!raw) return DEFAULT_STATE
    const parsed = JSON.parse(raw) as Partial<StudentState>
    const mode: StudentMode = parsed.mode === 'school' ? 'school' : 'solo'
    return {
      onboardingDone: Boolean(parsed.onboardingDone),
      mode,
      // A school saved under its old name is read under its new one.
      joinedSchoolIds: Array.isArray(parsed.joinedSchoolIds)
        ? parsed.joinedSchoolIds.filter((x): x is string => typeof x === 'string').map(id => RENAMED_SCHOOL_IDS[id] ?? id)
        : [],
      gradesBySchool:
        parsed.gradesBySchool && typeof parsed.gradesBySchool === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.gradesBySchool as Record<string, string>).map(([id, grade]) => [RENAMED_SCHOOL_IDS[id] ?? id, grade]),
            )
          : {},
      joinedClassIds: Array.isArray(parsed.joinedClassIds)
        ? parsed.joinedClassIds.filter((x): x is string => typeof x === 'string')
        : [],
      pinnedClassIds: Array.isArray(parsed.pinnedClassIds)
        ? parsed.pinnedClassIds.filter((x): x is string => typeof x === 'string')
        : [],
      classOverrides:
        parsed.classOverrides && typeof parsed.classOverrides === 'object'
          ? (parsed.classOverrides as Record<string, ClassOverride>)
          : {},
      acknowledgedUpdates: Array.isArray(parsed.acknowledgedUpdates)
        ? parsed.acknowledgedUpdates.filter((x): x is string => typeof x === 'string')
        : [],
    }
  } catch {
    return DEFAULT_STATE
  }
}

let state: StudentState = typeof window !== 'undefined' ? readStored() : DEFAULT_STATE
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // Never break store updates.
    }
  }
}

function update(updater: (prev: StudentState) => StudentState) {
  state = updater(state)
  try {
    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage unavailable; keep in-memory state.
  }
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

let gated: { from: StudentState; view: StudentState } | null = null

/**
 * What the app sees. While School is put away (DECISIONS N87) everyone reads as On My Own; what is saved is never
 * rewritten, so turning School back on restores the saved mode, schools and classes.
 */
export function getStudentState(): StudentState {
  if (schoolIsOn() || state.mode === 'solo') return state
  if (gated?.from !== state) gated = { from: state, view: { ...state, mode: 'solo' } }
  return gated.view
}

export function useStudentState(): StudentState {
  return useSyncExternalStore(subscribe, getStudentState, () => DEFAULT_STATE)
}

export function setStudentMode(mode: StudentMode): void {
  update(prev => {
    // Switching to With My School when no school is joined yet brings in The Study Academy with default classes
    // so the mode switcher in Settings immediately shows a real school tab with pockets.
    if (mode === 'school' && prev.joinedSchoolIds.length === 0) {
      return {
        ...prev,
        mode: 'school',
        joinedSchoolIds: ['study-academy'],
        gradesBySchool: { ...prev.gradesBySchool, 'study-academy': 'Grade 10' },
        joinedClassIds:
          prev.joinedClassIds.length > 0
            ? prev.joinedClassIds
            : ['ea-math-10', 'ea-science-10', 'ea-english-10', 'ea-computing-club'],
      }
    }
    return { ...prev, mode }
  })
}

export function completeOnboarding(input: {
  mode: StudentMode
  schoolId?: string | null
  grade?: string | null
  classIds?: readonly string[]
}): void {
  update(prev => {
    const joinedSchoolIds =
      input.schoolId && !prev.joinedSchoolIds.includes(input.schoolId)
        ? [...prev.joinedSchoolIds, input.schoolId]
        : prev.joinedSchoolIds
    const gradesBySchool =
      input.schoolId && input.grade
        ? { ...prev.gradesBySchool, [input.schoolId]: input.grade }
        : prev.gradesBySchool
    const nextClasses = [...prev.joinedClassIds]
    for (const id of input.classIds ?? []) {
      if (!nextClasses.includes(id)) nextClasses.push(id)
    }
    return {
      ...prev,
      onboardingDone: true,
      mode: input.mode,
      joinedSchoolIds,
      gradesBySchool,
      joinedClassIds: nextClasses,
    }
  })
}

export function joinSchoolAndClasses(schoolId: string, grade: string, classIds: readonly string[]): void {
  update(prev => {
    const joinedSchoolIds = prev.joinedSchoolIds.includes(schoolId)
      ? prev.joinedSchoolIds
      : [...prev.joinedSchoolIds, schoolId]
    const nextClasses = [...prev.joinedClassIds]
    for (const id of classIds) {
      if (!nextClasses.includes(id)) nextClasses.push(id)
    }
    return {
      ...prev,
      mode: 'school',
      joinedSchoolIds,
      gradesBySchool: { ...prev.gradesBySchool, [schoolId]: grade },
      joinedClassIds: nextClasses,
    }
  })
}

export function togglePinClass(classId: string): void {
  update(prev => {
    const exists = prev.pinnedClassIds.includes(classId)
    const pinnedClassIds = exists
      ? prev.pinnedClassIds.filter(id => id !== classId)
      : [...prev.pinnedClassIds, classId]
    return { ...prev, pinnedClassIds }
  })
}

export function editClassDetails(classId: string, patch: ClassOverride): void {
  update(prev => ({
    ...prev,
    classOverrides: {
      ...prev.classOverrides,
      [classId]: { ...prev.classOverrides[classId], ...patch },
    },
  }))
}

export function leaveClass(classId: string): void {
  update(prev => ({
    ...prev,
    joinedClassIds: prev.joinedClassIds.filter(id => id !== classId),
    pinnedClassIds: prev.pinnedClassIds.filter(id => id !== classId),
  }))
}

export function acknowledgeClassUpdate(classId: string): void {
  update(prev => ({
    ...prev,
    acknowledgedUpdates: prev.acknowledgedUpdates.includes(classId)
      ? prev.acknowledgedUpdates
      : [...prev.acknowledgedUpdates, classId],
  }))
}

export function getJoinedSchools(s: StudentState): DemoSchool[] {
  return s.joinedSchoolIds.map(id => getDemoSchool(id)).filter((x): x is DemoSchool => x !== null)
}

/**
 * Active classes for a school, pinned first, then remaining classes in the exact order added.
 */
export function getOrderedSchoolClasses(s: StudentState, schoolId: string): DemoClass[] {
  const joined = s.joinedClassIds
    .map(id => getDemoClass(id))
    .filter((c): c is DemoClass => Boolean(c && c.schoolId === schoolId && !c.past))
    .map(c => {
      const ov = s.classOverrides[c.id]
      if (!ov) return c
      return {
        ...c,
        teacherId: ov.teacherId ?? c.teacherId,
        grade: ov.grade ?? c.grade,
      }
    })
  const pinnedSet = new Set(s.pinnedClassIds)
  const pinned = joined.filter(c => pinnedSet.has(c.id))
  const rest = joined.filter(c => !pinnedSet.has(c.id))
  return [...pinned, ...rest]
}

export function classHasPendingUpdate(s: StudentState, cls: DemoClass): boolean {
  return Boolean(cls.hasUpdate) && !s.acknowledgedUpdates.includes(cls.id)
}

export function getAllJoinedActiveClasses(s: StudentState): DemoClass[] {
  const all: DemoClass[] = []
  for (const schoolId of s.joinedSchoolIds) {
    all.push(...getOrderedSchoolClasses(s, schoolId))
  }
  return all
}

export function rehydrateStudentStore(): void {
  state = typeof window !== 'undefined' ? readStored() : DEFAULT_STATE
  emit()
}

export function setStudentStateDirect(next: Partial<StudentState>): void {
  update(() => ({ ...DEFAULT_STATE, ...next }))
}

export function resetStudentStoreForTest(initial?: Partial<StudentState>): void {
  state = { ...DEFAULT_STATE, ...initial }
  try {
    if (initial) localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(state))
    else localStorage.removeItem(STUDENT_STORAGE_KEY)
  } catch {
    // ignore
  }
  emit()
}

export function demoClassList(): readonly DemoClass[] {
  return DEMO_CLASSES
}
