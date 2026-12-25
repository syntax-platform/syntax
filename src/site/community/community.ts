import { isLevel, LEVEL_NAMES, SUBJECT_SHELVES, shelfOf, type CourseDoc } from '@syntax-platform/course'
import { logWarn } from '../core/log'
import { serverUrl } from '../core/server'
import { isOfficial, officialCourses, type SiteCourse } from '../courses'
import { coverOfDoc, EMPTY_PROGRESS, withDoc } from '../courses/fromDoc'
import { getUnitCircleStarterCourse } from '../courses/installCourse'
import { COMMUNITY_BUNDLES, type Bundle } from './bundles'
import type { ChoiceGroup } from '../library/choices'
import { FEATURED_IDS, NEW_ARRIVALS } from './communityShelves'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { matchesSearch, normalizeSearchText, type CourseCoverHue, type LibraryCourse } from '../library/libraryModel'

export type CommunityOrder = 'name' | 'newest' | 'longest' | 'shortest'

export const COMMUNITY_ORDERS: ReadonlyArray<{ id: CommunityOrder; label: string }> = [
  { id: 'name', label: 'Name' },
  { id: 'newest', label: 'Newest First' },
  { id: 'longest', label: 'Most Lessons' },
  { id: 'shortest', label: 'Fewest Lessons' },
]

const ORDER_KEY = 'syntax.library.community-order.v1'

export function readCommunityOrder(): CommunityOrder {
  try {
    const saved = localStorage.getItem(ORDER_KEY)
    return COMMUNITY_ORDERS.find(order => order.id === saved)?.id ?? 'name'
  } catch {
    return 'name'
  }
}

export function saveCommunityOrder(order: CommunityOrder): void {
  try {
    localStorage.setItem(ORDER_KEY, order)
  } catch {
    // The order still holds until the page is left.
  }
}

export interface CommunityCourse {
  site: SiteCourse
  course: LibraryCourse
}

export interface RemoteCommunityCourse {
  id: string
  name: string
  subject: string | null
  description: string | null
  colour: string | null
  picture: string | null
  /** Not sent by a server from before levels. */
  level?: string | null
  lessons: number
  pages: number
  releaseNumber: number
  version: number
  publishedAt: number
  maker: { id: string; name: string; official: boolean } | null
}

/** The Community API endpoint: relative /api/community in local dev, or the configured course server on Beta/Stable. */
export function communityApiUrl(): string | null {
  const base = serverUrl()
  if (!base) return null
  if (typeof window !== 'undefined' && base === window.location.origin) {
    return '/api/community'
  }
  return `${base}/api/community`
}

/** Converts one published Postgres course summary into the shape Community screens render. */
function remoteToCommunityCourse(item: RemoteCommunityCourse): CommunityCourse {
  const lessonCount = Math.max(0, Math.floor(item.lessons || 0))
  const lessons = Array.from({ length: lessonCount }, (_, index) => ({
    id: `lesson-${index + 1}`,
    name: `Lesson ${index + 1}`,
  }))
  const cover = coverOfDoc({
    id: item.id,
    name: item.name,
    colour: (item.colour ?? undefined) as CourseDoc['colour'],
    picture: item.picture ?? undefined,
  })
  const publishedAt = typeof item.publishedAt === 'number' && Number.isFinite(item.publishedAt) ? item.publishedAt : 0
  const site = withDoc({
    id: item.id,
    name: item.name,
    subject: item.subject?.trim() || null,
    level: isLevel(item.level) ? LEVEL_NAMES[item.level] : null,
    author: item.maker?.name ?? '',
    maker: item.maker ?? null,
    quietLine: item.description?.trim() || 'Interactive lessons.',
    cover,
    lessons,
    progress: EMPTY_PROGRESS,
    addedAt: publishedAt,
    createdAt: publishedAt,
    origin: 'community',
    enabled: true,
    isSample: false,
  })
  return { site, course: siteCourseToLibraryCourse(site) }
}

/** Merges built-in official courses with published server courses, keeping one entry per course id. */
export function mergeCommunityCourses(
  builtIn: readonly CommunityCourse[],
  remote: readonly CommunityCourse[],
): CommunityCourse[] {
  if (remote.length === 0) return [...builtIn]
  const seen = new Set(builtIn.map(item => item.course.id))
  const merged = [...builtIn]
  for (const item of remote) {
    if (seen.has(item.course.id)) continue
    seen.add(item.course.id)
    merged.push(item)
  }
  return merged
}

/** Fetches user-published courses from Postgres GET /api/community, degrading cleanly when offline or unreachable. */
export async function fetchCommunityCourses(signal?: AbortSignal): Promise<CommunityCourse[]> {
  const url = communityApiUrl()
  if (!url) return []
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    logWarn('community', 'community.offline', 'Offline: showing built-in Community courses only.')
    return []
  }
  try {
    const response = await fetch(url, { signal })
    if (!response.ok) {
      logWarn('community', 'community.fetch_failed', 'Could not load published Community courses from the server.', {
        status: response.status,
      })
      return []
    }
    const payload = (await response.json().catch(() => null)) as { courses?: unknown } | null
    if (!payload || !Array.isArray(payload.courses)) {
      logWarn('community', 'community.fetch_invalid', 'Community server returned an unexpected shape.')
      return []
    }
    const valid: CommunityCourse[] = []
    for (const raw of payload.courses) {
      if (!raw || typeof raw !== 'object') continue
      const item = raw as Partial<RemoteCommunityCourse>
      if (typeof item.id !== 'string' || !item.id || typeof item.name !== 'string' || !item.name) continue
      valid.push(remoteToCommunityCourse(item as RemoteCommunityCourse))
    }
    return valid
  } catch (error) {
    if (signal?.aborted) return []
    logWarn('community', 'community.fetch_failed', 'Could not reach the Community server. Showing built-in courses.', {
      error: String(error),
    })
    return []
  }
}

/** Every built-in course anyone can add immediately, before published server courses arrive. */
export function readCommunityCourses(): CommunityCourse[] {
  const own = [...officialCourses(), getUnitCircleStarterCourse()]
  return own.map(site => ({ site, course: siteCourseToLibraryCourse(site) }))
}

export function bundleMaker(bundle: Bundle): string {
  return bundle.maker
}

/** The day a course arrived, for the ones Community calls new. */
export const ARRIVED_ON: ReadonlyMap<string, string> = new Map(NEW_ARRIVALS.map(({ id, date }) => [id, date]))

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
export const dayOf = (date: string) => DAY.format(new Date(date))

export const countOf = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

export interface CommunityMaker {
  name: string
  /** The account has the official check. */
  official: boolean
  courses: CommunityCourse[]
  bundles: Bundle[]
}

/** Everyone who made something on Community, with what they made. The official first, then by how much they made. */
export function readMakers(courses: readonly CommunityCourse[]): CommunityMaker[] {
  const makers = new Map<string, CommunityMaker>()
  const of = (name: string, official: boolean) => {
    const maker = makers.get(name) ?? { name, official, courses: [], bundles: [] }
    makers.set(name, maker)
    return maker
  }
  for (const item of courses) if (item.course.author) of(item.course.author, isOfficial(item.site)).courses.push(item)
  for (const bundle of COMMUNITY_BUNDLES) of(bundleMaker(bundle), true).bundles.push(bundle)
  const made = (maker: CommunityMaker) => maker.courses.length + maker.bundles.length
  return [...makers.values()].sort((a, b) => Number(b.official) - Number(a.official) || made(b) - made(a) || a.name.localeCompare(b.name))
}

/** The subjects someone has made courses in, by name. */
export const subjectsOf = (maker: CommunityMaker): string[] => [...new Set(maker.courses.map(item => shelfOf(item.course.subject)))].sort()

const MAKER_HUES: readonly CourseCoverHue[] = ['blue', 'violet', 'amber', 'rose', 'green', 'teal', 'indigo', 'emerald', 'sky', 'orange', 'coral', 'plum']

/** A maker's own colour, the same wherever they appear: worked out from their name, so it never needs saving. */
export function makerHue(name: string): CourseCoverHue {
  if (name === 'Syntax') return 'blue'
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return MAKER_HUES[h % MAKER_HUES.length]!
}

const NAME_COLLATOR = typeof Intl !== 'undefined' ? new Intl.Collator() : null
const compareNames = (a: string, b: string) => (NAME_COLLATOR ? NAME_COLLATOR.compare(a, b) : a.localeCompare(b))
const compareDaysDesc = (a: string, b: string) => (b < a ? -1 : b > a ? 1 : 0)

export interface CommunityChoice {
  subject: string | null
  maker: string | null
}

/** Community: Featured when browsing, the bundles, every course (those to add first), and shelves by subject, narrowed by search, subject and maker. */
export function arrangeCommunity(input: {
  courses: readonly CommunityCourse[]
  inLibrary: ReadonlySet<string>
  choice: CommunityChoice
  query: string
  order: CommunityOrder
  /** What the counts beside the subjects count: the list they stand over. */
  of?: 'all' | 'courses' | 'bundles'
  onChoose: (patch: Partial<CommunityChoice>) => void
}) {
  const { courses, inLibrary, query, order, of = 'all', onChoose } = input
  const shelf = (item: CommunityCourse): string => shelfOf(item.course.subject)
  const standing = new Set(courses.map(shelf))
  const subjects = SUBJECT_SHELVES.filter(name => standing.has(name)) as readonly string[]
  const makers = [...new Set([...courses.flatMap(item => item.course.author || []), ...COMMUNITY_BUNDLES.map(bundleMaker)])].sort()
  const subject = input.choice.subject && subjects.includes(input.choice.subject) ? input.choice.subject : null
  const maker = input.choice.maker && makers.includes(input.choice.maker) ? input.choice.maker : null
  const subjectById = new Map(courses.map(item => [item.course.id, shelf(item)]))
  const words = normalizeSearchText(query)

  const courseFits = (item: CommunityCourse, pick: CommunityChoice) =>
    matchesSearch(item.course, query) &&
    (!pick.subject || shelf(item) === pick.subject) &&
    (!pick.maker || item.course.author === pick.maker)
  const bundleFits = (bundle: Bundle, pick: CommunityChoice) =>
    (!words || normalizeSearchText(`${bundle.name} ${bundle.description} ${bundleMaker(bundle)}`).includes(words)) &&
    (!pick.subject || bundle.courseIds.some(id => subjectById.get(id) === pick.subject)) &&
    (!pick.maker || bundleMaker(bundle) === pick.maker)
  const countWith = (patch: Partial<CommunityChoice>) => {
    const pick = { subject, maker, ...patch }
    const fitting = of === 'bundles' ? 0 : courses.filter(item => courseFits(item, pick)).length
    return fitting + (of === 'courses' ? 0 : COMMUNITY_BUNDLES.filter(bundle => bundleFits(bundle, pick)).length)
  }

  // A course with no day of arrival has always been here, so it comes after every one that has.
  const day = (item: CommunityCourse) => {
    const fixed = ARRIVED_ON.get(item.course.id)
    if (fixed) return fixed
    return item.site.origin === 'community' && item.site.addedAt > 0
      ? new Date(item.site.addedAt).toISOString().slice(0, 10)
      : ''
  }
  const byOrder = (a: CommunityCourse, b: CommunityCourse) => {
    const size = a.course.totalLessons - b.course.totalLessons
    const ranked = order === 'longest' ? -size : order === 'shortest' ? size : order === 'newest' ? compareDaysDesc(day(a), day(b)) : 0
    return ranked || compareNames(a.course.name, b.course.name)
  }
  // What is still to add comes first in every list and shelf; what is already in the Library waits at the end.
  const added = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  const byStanding = (a: CommunityCourse, b: CommunityCourse) => added(a) - added(b) || byOrder(a, b)
  const found = courses.filter(item => courseFits(item, { subject, maker })).sort(byStanding)
  const bundles = COMMUNITY_BUNDLES.filter(bundle => bundleFits(bundle, { subject, maker }))

  const groups: ChoiceGroup[] = [
    {
      key: 'subject',
      heading: 'Subject',
      active: subject ?? maker ? subject : 'all',
      items: [
        { key: 'all', label: 'Everything', count: countWith({ subject: null, maker: null }) },
        ...subjects.map(name => ({ key: name, label: name, count: countWith({ subject: name }) })),
      ],
      onPick: key => onChoose(key === 'all' ? { subject: null, maker: null } : { subject: key === subject ? null : key }),
    },
    {
      key: 'maker',
      heading: 'Made By',
      active: maker,
      items: makers.map(name => ({ key: name, label: name, count: countWith({ maker: name }) })),
      onPick: key => onChoose({ maker: key === maker ? null : key }),
    },
  ]

  // Featured only opens the page: once anything is searched or chosen, the results are the page.
  const browsing = !words && !subject && !maker
  const byId = new Map(courses.map(item => [item.course.id, item]))
  const featured = browsing ? FEATURED_IDS.flatMap(id => byId.get(id) ?? []) : []

  // While browsing, every course also stands on a shelf for its subject, under the whole list. Once a subject, a maker or
  // a search is chosen, the one list is the answer.
  const shelves = browsing ? subjects.map(name => ({ subject: name, courses: found.filter(item => shelf(item) === name) })) : []

  return {
    groups,
    shelves,
    featured,
    filterCount: [subject, maker].filter(Boolean).length,
    bundles,
    newToYou: found.filter(item => !inLibrary.has(item.course.id)),
    alreadyHere: found.filter(item => inLibrary.has(item.course.id)),
    shown: found,
  }
}
