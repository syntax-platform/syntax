import { createContext, useContext, useMemo, useState } from 'react'
import type { SiteCourse } from '../courses'
import { logWarn } from '../core/log'
import type { Bundle } from './bundles'
import { readCommunityLessons, type CommunityLesson } from './community'
import type { CommunityPaths } from './communityPath'

/** What Community's screens need from the place they stand in: the Community website, or Settings inside Syntax. */
export interface CommunityHost {
  lessons: readonly CommunityLesson[]
  failed: boolean
  tryAgain: () => void
  /** The lessons in the Library, with the learner's place in each. The website cannot see them, so there it is empty. */
  mine: ReadonlyMap<string, SiteCourse>
  inLibrary: ReadonlySet<string>
  paths: CommunityPaths
  go: (path: string) => void
  notice: (message: string) => void
  /** The main key of a lesson that is not in the Library yet: what it says, and what it does. */
  addLesson: { label: string; run: (course: SiteCourse) => void }
  addBundle: { label: (missing: number, total: number) => string; run: (bundle: Bundle) => void }
  /** Only where the Library can be seen. */
  start?: (course: SiteCourse, stepId: string) => void
  seeBundle?: (bundle: Bundle) => void
}

const Host = createContext<CommunityHost | null>(null)
export const CommunityHostProvider = Host.Provider

export function useCommunity(): CommunityHost {
  const host = useContext(Host)
  if (!host) throw new Error('A Community screen was drawn outside a CommunityHostProvider.')
  return host
}

/** The lessons anyone can add. They come with the page today, so they never load slowly; reading them can still fail. */
export function useCommunityLessons() {
  const [attempt, setAttempt] = useState(0)
  const read = useMemo(() => {
    try {
      return { lessons: readCommunityLessons(), failed: false }
    } catch (error) {
      logWarn('community', 'community.read_failed', 'Community could not be read.', { error: String(error), attempt })
      return { lessons: [], failed: true }
    }
  }, [attempt])
  return { ...read, tryAgain: () => setAttempt(n => n + 1) }
}
