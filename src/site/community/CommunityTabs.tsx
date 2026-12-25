import { useMemo, useState } from 'react'
import { ArrowUpDown, ChevronRight } from 'lucide-react'
import { isOfficial } from '../courses'
import { courseColorVars } from '../home/HomeDecor'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { Arrive } from '../ui/loading'
import { Section } from '../ui/page'
import { StateBlock } from '../ui/state'
import { COMMUNITY_BUNDLES, missingFrom } from './bundles'
import {
  ARRIVED_ON, arrangeCommunity, COMMUNITY_ORDERS, countOf, readCommunityOrder, readMakers, saveCommunityOrder,
  type CommunityChoice, type CommunityCourse, type CommunityOrder,
} from './community'
import { BundleCards, Cover, CourseRows, Face, FeatureCard, Nothing, People, useLink } from './CommunityCards'
import { useCommunity } from './communityHost'
import { COMMUNITY } from './communityPath'
import { FEATURED_IDS } from './communityShelves'
import type { CommunityPlace } from './communityPath'

/** Community's four tabs: Discover, Courses, Bundles and Makers. Each keeps what was typed and chosen (CommunityScreens). */

export const NO_CHOICE: CommunityChoice = { subject: null, maker: null }

export interface TabProps {
  query: string
  onQuery: (next: string) => void
  choice: CommunityChoice
  onChoice: (next: CommunityChoice) => void
}

const has = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase())
const bundlesFor = (query: string) => COMMUNITY_BUNDLES.filter(bundle => has(`${bundle.name} ${bundle.description} ${bundle.maker}`, query))
/** One course of each name, so a shelf never shows the same course twice from different makers. */
const oncePerName = (list: readonly CommunityCourse[]) => list.filter((item, i) => list.findIndex(other => other.course.name === item.course.name) === i)

function useArranged(query: string, choice: CommunityChoice, order: CommunityOrder) {
  const { courses, inLibrary } = useCommunity()
  return useMemo(() => arrangeCommunity({ courses, inLibrary, choice, query, order, of: 'courses', onChoose: () => {} }), [courses, inLibrary, choice, query, order])
}

export function useMakers() {
  const { courses } = useCommunity()
  return useMemo(() => readMakers(courses), [courses])
}

/** The front: a little of everything, each with the way to all of it. Searching shows what matches, in kinds. */
function Discover({ query, onQuery }: TabProps) {
  const { waiting } = useCommunity()
  const makers = useMakers()
  const arranged = useArranged(query, NO_CHOICE, 'newest')
  if (query.trim()) {
    const people = makers.filter(maker => has(maker.name, query))
    const bundles = bundlesFor(query)
    if (!people.length && !bundles.length && !arranged.shown.length) return <Nothing query={query} onClear={() => onQuery('')} />
    return (
      <div className="cp-page" data-testid="community-found">
        {people.length > 0 && <Section title="Makers"><People makers={people} /></Section>}
        {arranged.shown.length > 0 && <Section title="Courses"><CourseRows courses={arranged.shown} /></Section>}
        {bundles.length > 0 && <Section title="Bundles"><BundleCards bundles={bundles} /></Section>}
      </div>
    )
  }
  // Which shelves stand here depends on the Library, so none is drawn and then taken away under the reader.
  return <Arrive state={waiting ? 'coming' : 'here'} label="Loading Community" testId="community-waiting" shape={DISCOVER_SHAPE}><Shelves /></Arrive>
}

/** Featured and Subjects, empty, at their real size. */
const DISCOVER_SHAPE = (
  <div className="cp-page cp-shape">
    <i className="sx-shape" />
    <div className="cp-features"><i className="sx-shape" /><i className="sx-shape" /></div>
    <i className="sx-shape" />
    <div className="cp-subjects">{Array.from({ length: 6 }, (_, i) => <i key={i} className="sx-shape" />)}</div>
  </div>
)

/** What Discover shows before anything is searched for. */
function Shelves() {
  const { inLibrary, go, start } = useCommunity()
  const link = useLink()
  const makers = useMakers()
  const arranged = useArranged('', NO_CHOICE, 'newest')
  // Discover adapts to what is already in the Library: hide already-added courses from Featured and New,
  // and omit bundles whose courses are all in the Library. The Courses and Bundles tabs still show everything.
  const featured = arranged.featured.filter(item => !inLibrary.has(item.course.id))
  const missing = oncePerName(arranged.shown.filter(item => !inLibrary.has(item.course.id)))
  // Once every Featured course is yours, the place at the top goes to what you could learn next.
  const next = featured.length > 0 ? [] : missing.slice(0, 2)
  const fresh = missing.filter(item => !next.includes(item) && (ARRIVED_ON.has(item.course.id) || !isOfficial(item.site)))
  const bundles = COMMUNITY_BUNDLES.filter(bundle => missingFrom(bundle, inLibrary).length > 0)
  const door = (view: CommunityPlace) => ({ href: COMMUNITY.place(view), onOpen: () => go(COMMUNITY.place(view)) })
  return (
    <div className="cp-page" data-testid="community-discover">
      {featured.length > 0 && (
        <Section title="Featured" testId="library-community-featured">
          <ul className="cp-features">{featured.map(item => <FeatureCard key={item.course.id} item={item} testId="community-featured" />)}</ul>
        </Section>
      )}
      {next.length > 0 && (
        <Section title="Next for You" testId="community-discover-next">
          <ul className="cp-features">{next.map(item => <FeatureCard key={item.course.id} item={item} testId="community-next" />)}</ul>
        </Section>
      )}
      {missing.length === 0 && start && (
        <StateBlock
          className="cp-complete"
          compact
          art="empty"
          title="You Have Every Course"
          description="Everything on Community is in your Library. New courses show up here."
          primaryAction={{ label: 'Open Library', onClick: () => go('/library'), testId: 'community-complete-library' }}
          secondaryAction={{ label: 'Make a Course', onClick: () => go('/create'), testId: 'community-complete-create' }}
          testId="community-complete"
        />
      )}
      <Section title="Course Types">
        <ul className="cp-subjects">
          {arranged.shelves.map(shelf => {
            const face = shelf.courses.find(item => isOfficial(item.site) && !FEATURED_IDS.includes(item.course.id)) ?? shelf.courses[0]!
            return (
              <li key={shelf.subject}>
                <a className="cp-subject cp-colour" style={courseColorVars(face.course.hue)} {...link(COMMUNITY.subject(shelf.subject))} data-testid={`community-subject-${shelf.subject}`}>
                  <Cover course={face.course} />
                  <span className="cp-subject-words">
                    <span className="cp-subject-name">{shelf.subject}</span>
                    <span className="cp-subject-count">{countOf(shelf.courses.length, 'Course')}</span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      </Section>
      {fresh.length > (next.length > 0 ? 1 : 0) && <Section title="New" testId="community-discover-new" {...door('courses')}><CourseRows courses={fresh.slice(0, 6)} /></Section>}
      {bundles.length > 0 && <Section title="Bundles" testId="community-discover-bundles" {...door('bundles')}><BundleCards bundles={bundles} /></Section>}
      <Section title="Makers" {...door('makers')}><People makers={makers.slice(0, 6)} /></Section>
    </div>
  )
}

/** How many makers stand beside the subjects before the way to all of them. */
const FEW_MAKERS = 5

/** Every course, narrowed by subject and maker, in the order chosen. */
function Courses({ query, onQuery, choice, onChoice }: TabProps) {
  const link = useLink()
  const makers = useMakers()
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)
  const arranged = useArranged(query, choice, order)
  const choose = (patch: Partial<CommunityChoice>) => onChoice({ ...choice, ...patch })
  const orderLabel = COMMUNITY_ORDERS.find(option => option.id === order)!.label
  const shown = makers.filter((maker, i) => i < FEW_MAKERS || maker.name === choice.maker)
  return (
    <div className="cp-page cp-courses" data-testid="community-all">
      <div className="cp-filters">
        <div className="cp-filter">
          <div className="cp-chips" role="group" aria-label="Type">
            {arranged.groups[0]!.items.map(item => {
              const all = item.key === 'all'
              const on = all ? choice.subject === null : choice.subject === item.key
              return (
                <button key={item.key} type="button" className="sx-community-chip" aria-pressed={on} data-testid={`community-chip-${item.key}`} onClick={() => choose({ subject: all || on ? null : item.key })}>
                  {all ? <>All<span className="cp-chip-more"> Subjects</span></> : item.label}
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
            {makers.length > shown.length && (
              <a className="cp-more" {...link(COMMUNITY.place('makers'))} data-testid="community-all-makers">
                All {makers.length} Makers
                <ChevronRight size={15} strokeWidth={2.4} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
      {arranged.shown.length === 0 ? (
        <Nothing query={query} onClear={() => { onChoice(NO_CHOICE); onQuery('') }} />
      ) : (
        <CourseRows courses={arranged.shown} />
      )}
    </div>
  )
}

function Bundles({ query, onQuery }: TabProps) {
  const bundles = bundlesFor(query)
  return <div className="cp-page">{bundles.length ? <BundleCards bundles={bundles} /> : <Nothing query={query} onClear={() => onQuery('')} />}</div>
}

function Makers({ query, onQuery }: TabProps) {
  const makers = useMakers().filter(maker => has(maker.name, query))
  return <div className="cp-page">{makers.length ? <People makers={makers} /> : <Nothing query={query} onClear={() => onQuery('')} />}</div>
}

export const COMMUNITY_TABS = { discover: Discover, courses: Courses, bundles: Bundles, makers: Makers }
