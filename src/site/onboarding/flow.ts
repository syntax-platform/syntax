import {
  DEMO_FRIEND_INVITES,
  DEMO_SCHOOLS,
  getDemoClass,
  getDemoSchool,
  type DemoClass,
  type DemoFriendInvite,
  type DemoSchool,
} from '../student/demoData'
import { schoolIsOn } from '../core/schoolSwitch'
import type { OnboardingEntry, OnboardingStepParam } from './arrivalLink'

/**
 * Which screens a person sees, in which order. Pure: the screens are in steps/, the state in
 * useFlow.ts. The list depends on how they arrived and what they have chosen so far, so Back,
 * the progress line and the next screen all come from one place.
 */

export type StepId =
  | 'welcome'
  | 'start'
  | 'find-school'
  | 'grade'
  | 'classes'
  | 'starters'
  | 'invitation'
  | 'friend'
  | 'expired'
  | 'all-set'

/** What the person has chosen. Only ids, so it can be kept in the browser's history. */
export interface Draft {
  path: 'school' | 'solo' | null
  schoolId: string | null
  /** The one class a teacher's link or a typed class code joins. */
  classId: string | null
  grade: string | null
  classIds: readonly string[]
  starterIds: readonly string[]
  /** "Not Your School?" was pressed on a link's invitation: the link's school is set aside. */
  searching: boolean
}

export type Arrival =
  | { kind: 'general'; schoolOnly: boolean }
  | { kind: 'class-link'; school: DemoSchool; cls: DemoClass }
  | { kind: 'school'; school: DemoSchool }
  | { kind: 'friend'; invite: DemoFriendInvite }
  | { kind: 'expired'; link: 'class' | 'school' | 'friend'; school: DemoSchool | null }

const EMPTY: Draft = {
  path: null,
  schoolId: null,
  classId: null,
  grade: null,
  classIds: [],
  starterIds: [],
  searching: false,
}

export function resolveArrival(entry: OnboardingEntry): Arrival {
  if (entry.kind === 'general') return { kind: 'general', schoolOnly: entry.initialStep === 'friend-after' }
  if (entry.kind === 'friend') {
    const invite = DEMO_FRIEND_INVITES[entry.inviteId]
    return invite ? { kind: 'friend', invite } : { kind: 'expired', link: 'friend', school: null }
  }
  const school = getDemoSchool(entry.schoolId)
  if (entry.kind === 'school') return school ? { kind: 'school', school } : { kind: 'expired', link: 'school', school: null }
  const cls = getDemoClass(entry.classId)
  if (!school || !cls || cls.schoolId !== school.id || cls.past) return { kind: 'expired', link: 'class', school }
  return { kind: 'class-link', school, cls }
}

/** What a link already says, so nobody is asked it again. */
export function firstDraft(arrival: Arrival): Draft {
  switch (arrival.kind) {
    case 'class-link':
      return { ...EMPTY, path: 'school', schoolId: arrival.school.id, classId: arrival.cls.id, grade: arrival.cls.grade }
    case 'school':
      return { ...EMPTY, path: 'school', schoolId: arrival.school.id, grade: onlyGrade(arrival.school) }
    case 'expired':
      return { ...EMPTY, path: 'school', schoolId: arrival.school?.id ?? null, grade: arrival.school ? onlyGrade(arrival.school) : null }
    case 'general':
      if (!schoolIsOn()) return { ...EMPTY, path: 'solo' }
      return { ...EMPTY, path: arrival.schoolOnly ? 'school' : null }
    case 'friend':
      return { ...EMPTY, path: 'solo' }
  }
}

/** The school's grade when it has only one, so that question is never asked. */
export function onlyGrade(school: DemoSchool): string | null {
  return school.grades.length === 1 ? school.grades[0]! : null
}

/** A dev preview opens one screen directly, with what that screen needs already chosen. */
export function previewStart(param: OnboardingStepParam | null): { step: StepId; draft?: Partial<Draft> } | null {
  const school = DEMO_SCHOOLS[0]!
  const inSchool = { path: 'school', schoolId: school.id } as const
  switch (param) {
    case 'welcome':
      return { step: 'welcome' }
    case 'mode':
      return { step: 'start' }
    case 'find-school':
    case 'school-search':
    case 'friend-after':
      return { step: 'find-school', draft: { path: 'school' } }
    case 'grade':
      return { step: 'grade', draft: inSchool }
    case 'classes':
      return { step: 'classes', draft: { ...inSchool, grade: school.grades[1] ?? school.grades[0]! } }
    case 'starters':
      return { step: 'starters', draft: { path: 'solo' } }
    case 'circle-join':
    case 'all-set':
      return { step: 'all-set', draft: { ...inSchool, grade: school.grades[1] ?? school.grades[0]! } }
    default:
      return null
  }
}

function schoolSteps(draft: Draft, schoolKnown: boolean): StepId[] {
  const school = draft.schoolId ? getDemoSchool(draft.schoolId) : null
  const askGrade = !school || school.grades.length > 1
  return [
    ...(schoolKnown ? [] : (['find-school'] as const)),
    // A class link or a class code has already said which class.
    ...(draft.classId ? [] : [...(askGrade ? (['grade'] as const) : []), 'classes' as const]),
    'all-set',
  ]
}

export function stepsOf(arrival: Arrival, draft: Draft): readonly StepId[] {
  switch (arrival.kind) {
    case 'general':
      if (arrival.schoolOnly) return schoolSteps(draft, false)
      // While School is put away (DECISIONS N87) there is no question of how to learn: everyone learns On My Own.
      if (!schoolIsOn()) return ['welcome', 'starters', 'all-set']
      return ['welcome', 'start', ...(draft.path === 'solo' ? (['starters', 'all-set'] as const) : schoolSteps(draft, false))]
    case 'class-link':
      return draft.searching ? ['invitation', ...schoolSteps(draft, false)] : ['invitation', 'all-set']
    case 'school':
      return ['invitation', ...schoolSteps(draft, !draft.searching)]
    case 'friend':
      return ['friend']
    case 'expired':
      return schoolIsOn() ? ['expired', ...schoolSteps(draft, Boolean(arrival.school))] : ['expired']
  }
}

/** Where finishing lands: the class a link or code joined, otherwise Home. */
export function finishTarget(draft: Draft): string {
  if (draft.path === 'school' && draft.schoolId && draft.classId) {
    return `/school/${encodeURIComponent(draft.schoolId)}/class/${encodeURIComponent(draft.classId)}?highlight=latest`
  }
  return '/'
}

/** The address of the first lesson of a shared course, or the course when it has no lessons. */
export function friendLessonTarget(courseId: string, firstLessonId: string | null): string {
  const course = `/course/${encodeURIComponent(courseId)}`
  return firstLessonId ? `${course}/lesson/${encodeURIComponent(firstLessonId)}` : course
}

/** What every screen is given. */
export interface StepProps {
  arrival: Arrival
  draft: Draft
  showSema: boolean
  /** Changes a choice on this screen. */
  choose: (patch: Partial<Draft>) => void
  /** Goes to the next screen of the person's path, with any last choices. */
  next: (patch?: Partial<Draft>) => void
  /** Saves what was chosen and opens the page it leads to. */
  finish: (target: string, patch?: Partial<Draft>) => void
  /** Opens a page without saving anything (Not Now, Go to Home). */
  leave: (target: string) => void
}
