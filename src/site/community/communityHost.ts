import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { SiteCourse } from '../courses'
import { logWarn } from '../core/log'
import type { Bundle } from './bundles'
import {
  communityApiUrl,
  fetchCommunityCourses,
  mergeCommunityCourses,
  readCommunityCourses,
  type CommunityCourse,
} from './community'
import type { CommunityPaths } from './communityPath'

/** What Community's screens need from the place they stand in: the Community website, or Settings inside Syntax. */
export interface CommunityHost {
  courses: readonly CommunityCourse[]
  failed: boolean
  /** The Library is still being read, so what is already in it is not known yet. The website never waits. */
  waiting?: boolean
  tryAgain: () => void
  /** The courses in the Library, with the learner's place in each. The website cannot see them, so there it is empty. */
  mine: ReadonlyMap<string, SiteCourse>
  inLibrary: ReadonlySet<string>
  paths: CommunityPaths
  go: (path: string) => void
  notice: (message: string) => void
  /** The main key of a course that is not in the Library yet: what it says, and what it does. */
  addCourse: { label: string; run: (course: SiteCourse) => void }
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

/** Built-in courses load immediately, and published server courses from Postgres merge in without duplicates. */
export function useCommunityCourses() {
  const [attempt, setAttempt] = useState(0)
  const [remote, setRemote] = useState<readonly CommunityCourse[]>([])
  const read = useMemo(() => {
    try {
      return { courses: readCommunityCourses(), failed: false }
    } catch (error) {
      logWarn('community', 'community.read_failed', 'Community could not be read.', { error: String(error), attempt })
      return { courses: [], failed: true }
    }
  }, [attempt])

  useEffect(() => {
    if (read.failed || !communityApiUrl()) return
    const controller = new AbortController()
    let active = true
    void fetchCommunityCourses(controller.signal).then(published => {
      if (active) setRemote(published)
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [attempt, read.failed])

  const courses = useMemo(
    () => (read.failed ? [] : mergeCommunityCourses(read.courses, remote)),
    [read.courses, read.failed, remote],
  )

  return { courses, failed: read.failed, tryAgain: () => setAttempt(n => n + 1) }
}
