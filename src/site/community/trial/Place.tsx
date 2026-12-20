// TRIAL ONLY (trial/community-browse). Community with its own tabs: Discover, Courses, Bundles, Makers.
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { ArrowUpDown, Check, ChevronDown, ChevronLeft } from 'lucide-react'
import { isOfficial } from '../../courses'
import { OfficialMark } from '../../components/OfficialMark'
import { LessonObject, LessonPicture } from '../../pixelCards/LessonTile'
import { InitialPicture } from '../../profile/InitialPicture'
import { FilterMenu } from '../../ui/menu/FilterMenu'
import { Key } from '../../ui/key'
import { pressLink, Section } from '../../ui/page'
import { SearchBox } from '../../ui/searchBox'
import { StateBlock } from '../../ui/state'
import { usePhone } from '../../ui/useMedia'
import { COMMUNITY_BUNDLES, missingFrom, type Bundle } from '../bundles'
import {
  ARRIVED_ON, arrangeCommunity, COMMUNITY_ORDERS, countOf, readCommunityOrder, readMakers, saveCommunityOrder,
  type CommunityChoice, type CommunityCourse, type CommunityMaker, type CommunityOrder,
} from '../community'
import { Featured } from '../CommunityLists'
import { CommunityPlaces } from '../CommunityPlaces'
import { CommunityMissing } from '../CommunityStates'
import { useCommunity } from '../communityHost'
import { FEATURED_IDS } from '../communityShelves'
import type { CommunityPlace, CommunityScreen } from '../communityPath'
import { hueOf } from './trial'
import '../../components/courseCover.css'
import './place.css'

const NONE: CommunityChoice = { subject: null, maker: null }
const subjectsOf = (maker: CommunityMaker) => [...new Set(maker.courses.map(item => shelfOf(item.course.subject)))].sort()
const oncePerName = (list: readonly CommunityCourse[]) => list.filter((item, i) => list.findIndex(other => other.course.name === item.course.name) === i)

function useLink() {
  const { go } = useCommunity()
  return (path: string) => ({ href: `#${path}`, onClick: (event: MouseEvent<HTMLAnchorElement>) => pressLink(event, () => go(path)) })
}

/** A card with its own link and its maker's: pressing anywhere else on it opens it too. */
function useCard(path: string) {
  const { go } = useCommunity()
  return (event: MouseEvent) => {
    if (!(event.target as Element).closest('a,button')) go(path)
  }
}

const PLACE_OF = { course: 'courses', bundle: 'bundles', maker: 'makers' } as const
const ALL = { courses: 'All Courses', bundles: 'All Bundles', makers: 'All Makers', discover: 'Discover' } as const
const SEARCH = { discover: 'Search Community', courses: 'Search Courses', bundles: 'Search Bundles', makers: 'Search Makers' } as const

/** The one row over every Community screen: what you look for, where you are, and the way to the website. */
export function PlaceBar({ screen, query, onQuery, end, tabs }: { screen: CommunityScreen | null; query: string; onQuery: (next: string) => void; end?: ReactNode; tabs: boolean }) {
  const { paths } = useCommunity()
  const link = useLink()
  const view: CommunityPlace = !screen ? 'discover' : screen.kind === 'place' ? screen.view : PLACE_OF[screen.kind]
  return (
    <div className="cp-bar" data-tabs={tabs || undefined}>
      <div className="cp-bar-look">
        {screen?.kind === 'place' ? (
          <SearchBox value={query} onChange={onQuery} label={SEARCH[view]} testId="community-search" />
        ) : (
          <a className="cp-back" {...link(paths.place(view))}>
            <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
            {ALL[view]}
          </a>
        )}
      </div>
      {tabs && <CommunityPlaces className="cp-tabs" view={view} />}
      {end && <div className="cp-bar-end">{end}</div>}
    </div>
  )
}

function Face({ name, size }: { name: string; size: number }) {
  return (
    <span className="cp-face" style={{ width: size, height: size }} aria-hidden="true">
      <InitialPicture name={name} colour={hueOf(name)} />
    </span>
  )
}

function By({ name, official }: { name: string; official: boolean }) {
  const { paths } = useCommunity()
  const link = useLink()
  return (
    <span className="cp-by">
      by <a {...link(paths.maker(name))}>{name}</a>
      {official && <OfficialMark size={14} />}
    </span>
  )
}

function Added() {
  return (
    <span className="cp-added">
      <Check size={15} strokeWidth={2.6} aria-hidden="true" />
      Added
    </span>
  )
}

/** A course in a list, in its own colour: its picture to the edge, its name, who made it, its subject and size. */
function CourseRow({ item, about = false, byline = true }: { item: CommunityCourse; about?: boolean; byline?: boolean }) {
  const { paths, inLibrary } = useCommunity()
  const { course, site } = item
  const path = paths.course(course.id)
  const link = useLink()
  const added = inLibrary.has(course.id)
  return (
    <li className={`cp-row sx-lib-hue-${course.hue}`} data-added={added || undefined} data-about={about || undefined} data-testid={`community-course-${course.id}`} onClick={useCard(path)}>
      <span className="cp-row-pic"><LessonPicture lesson={course} /></span>
      <span className="cp-row-words">
        <span className="cp-row-name">
          <a {...link(path)}>{course.name}</a>
          {FEATURED_IDS.includes(course.id) && <Featured />}
        </span>
        {about && <span className="cp-row-about">{site.quietLine}</span>}
        {byline && course.author && <span className="cp-facts"><By name={course.author} official={isOfficial(site)} /></span>}
        {added ? <Added /> : (
          <span className="cp-facts">
            {byline && <span>{shelfOf(course.subject)}</span>}
            <span>{countOf(course.totalLessons, 'Lesson')}</span>
          </span>
        )}
      </span>
    </li>
  )
}

export function CourseRows({ courses, ...rest }: { courses: readonly CommunityCourse[]; about?: boolean; byline?: boolean }) {
  return (
    <ul className="cp-rows" data-about={rest.about || undefined}>
      {courses.map(item => <CourseRow key={item.course.id} item={item} {...rest} />)}
    </ul>
  )
}

/** A featured course: big, in its own colour, with the key to add it. */
function FeatureCard({ item }: { item: CommunityCourse }) {
  const { paths, inLibrary, addCourse } = useCommunity()
  const link = useLink()
  const { course, site } = item
  const path = paths.course(course.id)
  const added = inLibrary.has(course.id)
  return (
    <li className={`cp-feature sx-lib-hue-${course.hue}`} data-added={added || undefined} onClick={useCard(path)}>
      <span className="cp-feature-pic"><LessonPicture lesson={course} size="large" /></span>
      <div className="cp-feature-words">
        <h3><a {...link(path)}>{course.name}</a></h3>
        <p className="cp-feature-about">{site.quietLine}</p>
        <p className="cp-facts">
          {course.author && <By name={course.author} official={isOfficial(site)} />}
          <span>{countOf(course.totalLessons, 'Lesson')}</span>
        </p>
        <div className="cp-feature-act">
          {added ? <Added /> : <Key size="small" width="words" onClick={() => addCourse.run(site)}>{addCourse.label}</Key>}
        </div>
      </div>
    </li>
  )
}

export function BundleCards({ bundles, byline = true }: { bundles: readonly Bundle[]; byline?: boolean }) {
  return <ul className="cp-bundles">{bundles.map(bundle => <BundleCard key={bundle.id} bundle={bundle} byline={byline} />)}</ul>
}

/** A bundle's first three courses, each a little over the last. */
export function BundlePics({ bundle }: { bundle: Bundle }) {
  const { courses } = useCommunity()
  const inside = bundle.courseIds.flatMap(id => courses.find(item => item.course.id === id) ?? [])
  return (
    <span className="cp-bundle-pics" aria-hidden="true">
      {inside.slice(0, 3).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
    </span>
  )
}

function BundleCard({ bundle, byline }: { bundle: Bundle; byline: boolean }) {
  const { paths, inLibrary } = useCommunity()
  const link = useLink()
  const path = paths.bundle(bundle.id)
  const added = missingFrom(bundle, inLibrary).length === 0
  return (
    <li className="cp-bundle" data-added={added || undefined} onClick={useCard(path)} data-testid={`community-bundle-${bundle.id}`}>
      <BundlePics bundle={bundle} />
      <span className="cp-bundle-words">
        <a className="cp-bundle-name" {...link(path)}>{bundle.name}</a>
        <span className="cp-facts">
          {byline && <By name={bundle.maker} official />}
          <span>{countOf(bundle.courseIds.length, 'Course')}</span>
        </span>
      </span>
      {added && <Added />}
    </li>
  )
}

function People({ makers }: { makers: readonly CommunityMaker[] }) {
  const { paths } = useCommunity()
  const link = useLink()
  return (
    <ul className="cp-people">
      {makers.map(maker => (
        <li key={maker.name}>
          <a className={`cp-person sx-lib-hue-${hueOf(maker.name)}`} {...link(paths.maker(maker.name))} data-testid={`community-maker-${maker.name}`}>
            <Face name={maker.name} size={56} />
            <span className="cp-person-words">
              <span className="cp-person-name">
                <span>{maker.name}</span>
                {maker.official && <OfficialMark size={15} />}
              </span>
              <span className="cp-person-facts">{countOf(maker.courses.length, 'Course')} · {subjectsOf(maker).join(', ')}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

function Nothing({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <StateBlock
      art="search"
      title={query.trim() ? `Nothing Matches "${query.trim().slice(0, 40)}"` : 'Nothing Matches These Filters'}
      description="Try fewer words, or show everything again."
      primaryAction={{ label: 'Show Everything', onClick: onClear, testId: 'community-clear' }}
      testId="community-nothing"
    />
  )
}

interface PlaceProps {
  query: string
  onQuery: (next: string) => void
}

const has = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase())
const bundlesFor = (query: string) => COMMUNITY_BUNDLES.filter(bundle => has(`${bundle.name} ${bundle.description} ${bundle.maker}`, query))

function useArranged(query: string, choice: CommunityChoice, order: CommunityOrder) {
  const { courses, inLibrary } = useCommunity()
  return useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice, query, order, of: 'courses', onChoose: () => {} }),
    [courses, inLibrary, choice, query, order],
  )
}

function useMakers() {
  const { courses } = useCommunity()
  return useMemo(() => readMakers(courses), [courses])
}

function Discover({ query, onQuery }: PlaceProps) {
  const { paths, inLibrary, go } = useCommunity()
  const link = useLink()
  const makers = useMakers()
  const arranged = useArranged(query, NONE, 'newest')
  if (query.trim()) {
    const people = makers.filter(maker => has(maker.name, query))
    const bundles = bundlesFor(query)
    if (!people.length && !bundles.length && !arranged.shown.length) return <Nothing query={query} onClear={() => onQuery('')} />
    return (
      <div className="cp-page">
        {people.length > 0 && <Section title="Makers"><People makers={people} /></Section>}
        {arranged.shown.length > 0 && <Section title="Courses"><CourseRows courses={arranged.shown} /></Section>}
        {bundles.length > 0 && <Section title="Bundles"><BundleCards bundles={bundles} /></Section>}
      </div>
    )
  }
  const isAdded = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  const featured = [...arranged.featured].sort((a, b) => isAdded(a) - isAdded(b))
  const fresh = arranged.shown.filter(item => ARRIVED_ON.has(item.course.id) || !isOfficial(item.site))
  const newest = oncePerName(fresh).slice(0, 6)
  const door = (view: CommunityPlace) => ({ href: `#${paths.place(view)}`, onOpen: () => go(paths.place(view)) })
  return (
    <div className="cp-page" data-testid="community-discover">
      {featured.length > 0 && (
        <Section title="Featured">
          <ul className="cp-features">{featured.map(item => <FeatureCard key={item.course.id} item={item} />)}</ul>
        </Section>
      )}
      <Section title="Subjects">
        <ul className="cp-subjects">
          {arranged.shelves.map(shelf => {
            const face = shelf.courses.find(item => isOfficial(item.site) && !FEATURED_IDS.includes(item.course.id)) ?? shelf.courses[0]!
            return (
              <li key={shelf.subject}>
                <a className={`cp-subject sx-lib-hue-${face.course.hue}`} {...link(paths.place('courses'))} onClickCapture={() => { pressedSubject = shelf.subject }}>
                  <span className="cp-subject-words">
                    <span className="cp-subject-name">{shelf.subject}</span>
                    <span className="cp-subject-count">{countOf(shelf.courses.length, 'Course')}</span>
                  </span>
                  <span className="cp-subject-art"><LessonObject lesson={face.course} /></span>
                </a>
              </li>
            )
          })}
        </ul>
      </Section>
      {newest.length > 0 && <Section title="New" {...door('courses')}><CourseRows courses={newest} /></Section>}
      <Section title="Bundles" {...door('bundles')}><BundleCards bundles={COMMUNITY_BUNDLES} /></Section>
      <Section title="Makers" {...door('makers')}><People makers={makers.slice(0, 6)} /></Section>
    </div>
  )
}

const FEW_MAKERS = 5
/** The subject just pressed on Discover. The kept build gives each subject its own address instead. */
let pressedSubject: string | null = null

function Courses({ query, onQuery }: PlaceProps) {
  const makers = useMakers()
  const [choice, setChoice] = useState<CommunityChoice>(() => ({ subject: pressedSubject, maker: null }))
  useEffect(() => { pressedSubject = null }, [])
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)
  const [open, setOpen] = useState(false)
  const isPhone = usePhone()
  const arranged = useArranged(query, choice, order)
  const choose = (patch: Partial<CommunityChoice>) => setChoice(now => ({ ...now, ...patch }))
  const orderLabel = COMMUNITY_ORDERS.find(option => option.id === order)!.label
  const shown = open || isPhone ? makers : makers.filter((maker, i) => i < FEW_MAKERS || maker.name === choice.maker)
  return (
    <div className="cp-page cp-courses" data-testid="community-all">
      <div className="cp-filters">
        <div className="cp-filter">
          <div className="cp-chips" role="group" aria-label="Subject">
            {arranged.groups[0]!.items.map(item => {
              const all = item.key === 'all'
              const on = all ? choice.subject === null : choice.subject === item.key
              return (
                <button key={item.key} type="button" className="sx-community-chip" aria-pressed={on} onClick={() => choose({ subject: all || on ? null : item.key })}>
                  {all ? 'All Subjects' : item.label}
                  {!all && <span className="sx-community-chip-count">{item.count}</span>}
                </button>
              )
            })}
          </div>
          <FilterMenu
            className="sx-tool-menu"
            icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
            triggerLabel={orderLabel}
            triggerAriaLabel={`Sort: ${orderLabel}`}
            ariaLabel="Sort Courses"
            triggerTestId="community-sort"
            align="end"
            groups={[{
              label: 'Sort',
              value: order,
              options: COMMUNITY_ORDERS.map(option => ({ value: option.id, label: option.label })),
              onSelect: (next: CommunityOrder) => {
                setOrder(next)
                saveCommunityOrder(next)
              },
              itemTestIdPrefix: 'community-sort',
            }]}
          />
        </div>
        {makers.length > 1 && (
          <div className="cp-chips" role="group" aria-label="Made By">
            {shown.map(maker => {
              const on = choice.maker === maker.name
              return (
                <button key={maker.name} type="button" className="sx-community-chip cp-maker-chip" aria-pressed={on} onClick={() => choose({ maker: on ? null : maker.name })}>
                  <Face name={maker.name} size={24} />
                  {maker.name}
                </button>
              )
            })}
            {!isPhone && makers.length > FEW_MAKERS && (
              <button type="button" className="cp-more" aria-expanded={open} onClick={() => setOpen(now => !now)}>
                {open ? 'Fewer' : `All ${makers.length} Makers`}
                <ChevronDown size={15} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
      {arranged.shown.length === 0 ? (
        <Nothing query={query} onClear={() => { setChoice(NONE); onQuery('') }} />
      ) : (
        <CourseRows courses={arranged.shown} />
      )}
    </div>
  )
}

function Bundles({ query, onQuery }: PlaceProps) {
  const bundles = bundlesFor(query)
  return <div className="cp-page">{bundles.length ? <BundleCards bundles={bundles} /> : <Nothing query={query} onClear={() => onQuery('')} />}</div>
}

function Makers({ query, onQuery }: PlaceProps) {
  const makers = useMakers().filter(maker => has(maker.name, query))
  return <div className="cp-page">{makers.length ? <People makers={makers} /> : <Nothing query={query} onClear={() => onQuery('')} />}</div>
}

export const PLACES = { discover: Discover, courses: Courses, bundles: Bundles, makers: Makers }

/** Someone's profile: who they are on the left, everything they made on the right. */
export function MakerProfile({ id }: { id: string }) {
  const { inLibrary } = useCommunity()
  const maker = useMakers().find(item => item.name === id)
  if (!maker) return <CommunityMissing what="Maker" />
  const subjects = subjectsOf(maker)
  const lessons = maker.courses.reduce((sum, item) => sum + item.course.totalLessons, 0)
  const isAdded = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  return (
    <article className="cp-profile" data-testid="community-maker-page">
      <aside className={`cp-about sx-lib-hue-${hueOf(maker.name)}`} aria-label="About">
        <span className="cp-about-band" aria-hidden="true" />
        <Face name={maker.name} size={104} />
        <h1>
          {maker.name}
          {maker.official && <OfficialMark size={20} />}
        </h1>
        <p>{maker.official ? 'The courses that come with Syntax, made by the people who build it.' : 'Shares courses on Community.'}</p>
        <dl>
          <div><dt>{maker.courses.length === 1 ? 'Course' : 'Courses'}</dt><dd>{maker.courses.length}</dd></div>
          <div><dt>Lessons</dt><dd>{lessons}</dd></div>
          <div><dt>{subjects.length === 1 ? 'Subject' : 'Subjects'}</dt><dd>{subjects.length}</dd></div>
        </dl>
      </aside>
      <div className="cp-page cp-made">
        {subjects.map(subject => (
          <Section key={subject} title={subject}>
            <CourseRows about byline={false} courses={maker.courses.filter(item => shelfOf(item.course.subject) === subject).sort((a, b) => isAdded(a) - isAdded(b))} />
          </Section>
        ))}
        {maker.bundles.length > 0 && <Section title="Bundles"><BundleCards bundles={maker.bundles} byline={false} /></Section>}
      </div>
    </article>
  )
}
