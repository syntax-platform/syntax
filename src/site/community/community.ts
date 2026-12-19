import { officialCourses, type SiteCourse } from '../courses'
import { getDemoTeacher, type DemoTeacher } from '../student/demoData'
import { getUnitCircleStarterCourse } from '../courses/installCourse'
import { COMMUNITY_BUNDLES, type Bundle } from './bundles'
import type { ChoiceGroup } from '../library/choices'
import { FEATURED_IDS, NEW_ARRIVALS } from './communityShelves'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { getAvailableSubjects, matchesSearch, normalizeSearchText, type LibraryCourse } from '../library/libraryModel'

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

export interface CommunityLesson {
  site: SiteCourse
  course: LibraryCourse
}

/** Every lesson anyone can add. Today that is Syntax's own, which come with the website. */
export function readCommunityLessons(): CommunityLesson[] {
  return [...officialCourses(), getUnitCircleStarterCourse()].map(site => ({ site, course: siteCourseToLibraryCourse(site) }))
}

export function bundleMaker(bundle: Bundle): string {
  return getDemoTeacher(bundle.makerId).name
}

/** The day a lesson arrived, for the ones Community calls new. */
export const ARRIVED_ON: ReadonlyMap<string, string> = new Map(NEW_ARRIVALS.map(({ id, date }) => [id, date]))

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
export const dayOf = (date: string) => DAY.format(new Date(date))

export const countOf = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

export interface Maker {
  name: string
  lessons: CommunityLesson[]
  bundles: Bundle[]
  /** The drawn picture of a maker who has one. Syntax itself wears Sema. */
  avatar: DemoTeacher['avatar'] | null
}

/** Everyone who made something on Community, with what they made. Syntax first, then by how much they made. */
export function readMakers(lessons: readonly CommunityLesson[]): Maker[] {
  const makers = new Map<string, Maker>()
  const of = (name: string, avatar: Maker['avatar']) => {
    const maker = makers.get(name) ?? { name, lessons: [], bundles: [], avatar }
    makers.set(name, maker)
    return maker
  }
  for (const lesson of lessons) of(lesson.course.author, null).lessons.push(lesson)
  for (const bundle of COMMUNITY_BUNDLES) of(bundleMaker(bundle), getDemoTeacher(bundle.makerId).avatar).bundles.push(bundle)
  const made = (maker: Maker) => maker.lessons.length + maker.bundles.length
  return [...makers.values()].sort((a, b) => made(b) - made(a) || a.name.localeCompare(b.name))
}

export interface CommunityChoice {
  subject: string | null
  maker: string | null
}

/** Community: Featured and New when browsing, then bundles and lessons, narrowed by search, subject and maker. */
export function arrangeCommunity(input: {
  lessons: readonly CommunityLesson[]
  inLibrary: ReadonlySet<string>
  choice: CommunityChoice
  query: string
  order: CommunityOrder
  /** What the counts beside the subjects count: the list they stand over. */
  of?: 'all' | 'lessons' | 'bundles'
  onChoose: (patch: Partial<CommunityChoice>) => void
}) {
  const { lessons, inLibrary, query, order, of = 'all', onChoose } = input
  const subjects = getAvailableSubjects(lessons.map(lesson => lesson.course))
  const makers = [...new Set([...lessons.map(lesson => lesson.course.author), ...COMMUNITY_BUNDLES.map(bundleMaker)])].sort()
  const subject = input.choice.subject && subjects.includes(input.choice.subject) ? input.choice.subject : null
  const maker = input.choice.maker && makers.includes(input.choice.maker) ? input.choice.maker : null
  const subjectById = new Map(lessons.map(lesson => [lesson.course.id, lesson.course.subject]))
  const words = normalizeSearchText(query)

  const lessonFits = (lesson: CommunityLesson, pick: CommunityChoice) =>
    matchesSearch(lesson.course, query) &&
    (!pick.subject || lesson.course.subject === pick.subject) &&
    (!pick.maker || lesson.course.author === pick.maker)
  const bundleFits = (bundle: Bundle, pick: CommunityChoice) =>
    (!words || normalizeSearchText(`${bundle.name} ${bundle.description} ${bundleMaker(bundle)}`).includes(words)) &&
    (!pick.subject || bundle.courseIds.some(id => subjectById.get(id) === pick.subject)) &&
    (!pick.maker || bundleMaker(bundle) === pick.maker)
  const countWith = (patch: Partial<CommunityChoice>) => {
    const pick = { subject, maker, ...patch }
    const fitting = of === 'bundles' ? 0 : lessons.filter(lesson => lessonFits(lesson, pick)).length
    return fitting + (of === 'lessons' ? 0 : COMMUNITY_BUNDLES.filter(bundle => bundleFits(bundle, pick)).length)
  }

  // A lesson with no day of arrival has always been here, so it comes after every one that has.
  const day = (lesson: CommunityLesson) => ARRIVED_ON.get(lesson.course.id) ?? ''
  const byOrder = (a: CommunityLesson, b: CommunityLesson) => {
    const size = a.course.totalLessons - b.course.totalLessons
    const ranked = order === 'longest' ? -size : order === 'shortest' ? size : order === 'newest' ? day(b).localeCompare(day(a)) : 0
    return ranked || a.course.name.localeCompare(b.course.name)
  }
  const found = lessons.filter(lesson => lessonFits(lesson, { subject, maker })).sort(byOrder)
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

  // Featured and New only open the page: once anything is searched or chosen, the results are the page.
  const browsing = !words && !subject && !maker
  const byId = new Map(lessons.map(lesson => [lesson.course.id, lesson]))
  const featured = browsing ? FEATURED_IDS.flatMap(id => byId.get(id) ?? []) : []
  const newest = browsing
    ? NEW_ARRIVALS.flatMap(({ id, date }) => {
        const lesson = byId.get(id)
        return lesson ? [{ lesson, date }] : []
      })
    : []

  return {
    groups,
    featured,
    newest,
    filterCount: [subject, maker].filter(Boolean).length,
    bundles,
    newToYou: found.filter(lesson => !inLibrary.has(lesson.course.id)),
    alreadyHere: found.filter(lesson => inLibrary.has(lesson.course.id)),
    shown: found,
  }
}
