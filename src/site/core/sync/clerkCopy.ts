// Before 2026-12-21 the account's progress lived in the sign-in service, as `syntaxCloudV1` in Clerk's metadata. It
// lives on the course server now. A copy still in Clerk is joined to the account once, then removed (accountSync.ts).
import type { LessonFinishRecord } from '../../courses'

export interface ClerkUser {
  unsafeMetadata?: Record<string, unknown>
  update: (params: { unsafeMetadata: Record<string, unknown> }) => Promise<unknown>
}

export interface ClerkCopy {
  updatedAt: number
  progress: Record<string, unknown>
  activity: LessonFinishRecord[]
  library: string[]
  preferences: { theme?: unknown; soundOn?: unknown; prefs?: unknown }
}

export function readClerkCopy(user: ClerkUser): ClerkCopy | null {
  const copy = user.unsafeMetadata?.syntaxCloudV1 as Record<string, unknown> | null | undefined
  if (!copy || typeof copy !== 'object' || copy.v !== 1) return null
  const { progress, activity, library, theme, soundOn, prefs } = copy
  return {
    updatedAt: Date.parse(String(copy.updatedAt)) || 0,
    progress: progress && typeof progress === 'object' ? (progress as Record<string, unknown>) : {},
    activity: Array.isArray(activity) ? activity : [],
    library: Array.isArray(library) ? library.filter(id => typeof id === 'string' && id !== '') : [],
    preferences: { theme, soundOn, prefs },
  }
}

export async function removeClerkCopy(user: ClerkUser): Promise<void> {
  if (!user.unsafeMetadata?.syntaxCloudV1) return
  await user.update({ unsafeMetadata: { ...user.unsafeMetadata, syntaxCloudV1: null } })
}
