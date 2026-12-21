import { SUBJECT_SHELVES, shelfOf } from '@syntax-platform/course'
import { isOfficial, officialCourses, type SiteCourse } from '../courses'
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

/** Every course anyone can add. Today that is Syntax's own, which come with the website. */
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

/** Deterministic learner/play count for a course (trial display until server stats arrive). */
export function learnersOf(courseId: string): number {
  let h = 2166136261
  for (let i = 0; i < courseId.length; i += 1) {
    h ^= courseId.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const bucket = Math.abs(h) % 4200
  return 340 + bucket
}

export function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return String(n)
}

export function makerLearners(maker: CommunityMaker): number {
  return maker.courses.reduce((sum, item) => sum + learnersOf(item.course.id), 0)
}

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
  const day = (item: CommunityCourse) => ARRIVED_ON.get(item.course.id) ?? ''
  const byOrder = (a: CommunityCourse, b: CommunityCourse) => {
    const size = a.course.totalLessons - b.course.totalLessons
    const ranked = order === 'longest' ? -size : order === 'shortest' ? size : order === 'newest' ? day(b).localeCompare(day(a)) : 0
    return ranked || a.course.name.localeCompare(b.course.name)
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
