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

/** What Community's screens need to know and do: what is on it, and with an account what is in the Library. */
export interface CommunityHost {
  courses: readonly CommunityCourse[]
  failed: boolean
  /** The Library is still being read, so what is already in it is not known yet. */
  waiting?: boolean
  tryAgain: () => void
  /** The courses in the Library, with the learner's place in each. Signed out there are none. */
  mine: ReadonlyMap<string, SiteCourse>
  inLibrary: ReadonlySet<string>
  go: (path: string) => void
  notice: (message: string) => void
  /** The main key of a course that is not in the Library yet: what it says, and what it does. */
  addCourse: { label: string; run: (course: SiteCourse) => void }
  addBundle: { label: (missing: number, total: number) => string; run: (bundle: Bundle) => void }
  /** Only with an account. */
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

/** Published courses already fetched, so opening Community again does not wait or rebuild the shelves. */
let remoteKept: readonly CommunityCourse[] | null = null
let remoteAsk: Promise<readonly CommunityCourse[]> | null = null

/** Tests start with no published courses kept from an earlier one. */
export function resetCommunityCoursesForTest(): void {
  remoteKept = null
  remoteAsk = null
}

function askRemote(): Promise<readonly CommunityCourse[]> {
  remoteAsk ??= fetchCommunityCourses(new AbortController().signal).then(published => {
    remoteKept = published
    remoteAsk = null
    return published
  }, error => {
    remoteAsk = null
    throw error
  })
  return remoteAsk
}

/** How long Community's page waits for its published courses before it opens with the built-in ones. */
const SOON_MS = 500

/** Asks for the published courses ahead of the page, and never holds it up for long. */
export function publishedCoursesSoon(): Promise<unknown> {
  if (remoteKept || !communityApiUrl()) return Promise.resolve()
  return Promise.race([askRemote().catch(() => null), new Promise(resolve => setTimeout(resolve, SOON_MS))])
}

/** Built-in courses load immediately, and published server courses from Postgres merge in without duplicates. */
export function useCommunityCourses() {
  const [attempt, setAttempt] = useState(0)
  const [remote, setRemote] = useState<readonly CommunityCourse[]>(() => remoteKept ?? [])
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
    let active = true
    void askRemote().then(published => {
      // The same courses again are nothing new, so nothing is drawn again for them.
      if (active) setRemote(was => (JSON.stringify(was) === JSON.stringify(published) ? was : published))
    })
    return () => {
      active = false
    }
  }, [attempt, read.failed])

  const courses = useMemo(
    () => (read.failed ? [] : mergeCommunityCourses(read.courses, remote)),
    [read.courses, read.failed, remote],
  )

  return useMemo(() => ({
    courses,
    failed: read.failed,
    tryAgain: () => {
      remoteKept = null
      remoteAsk = null
      setAttempt(n => n + 1)
    },
  }), [courses, read.failed])
}
