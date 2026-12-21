import { useMemo, useState } from 'react'
import { ArrowUpDown, ChevronRight } from 'lucide-react'
import { isOfficial } from '../courses'
import { LessonObject } from '../pixelCards/LessonTile'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { Section } from '../ui/page'
import { COMMUNITY_BUNDLES } from './bundles'
import {
  ARRIVED_ON, arrangeCommunity, COMMUNITY_ORDERS, countOf, readCommunityOrder, readMakers, saveCommunityOrder,
  type CommunityChoice, type CommunityCourse, type CommunityOrder,
} from './community'
import { BundleCards, CourseRows, Face, FeatureCard, Nothing, People, useLink } from './CommunityCards'
import { useCommunity } from './communityHost'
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
  const { paths, inLibrary, go } = useCommunity()
  const link = useLink()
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
  const isAdded = (item: CommunityCourse) => Number(inLibrary.has(item.course.id))
  const featured = [...arranged.featured].sort((a, b) => isAdded(a) - isAdded(b))
  const fresh = arranged.shown.filter(item => ARRIVED_ON.has(item.course.id) || !isOfficial(item.site))
  const door = (view: CommunityPlace) => ({ href: `#${paths.place(view)}`, onOpen: () => go(paths.place(view)) })
  return (
    <div className="cp-page" data-testid="community-discover">
      {featured.length > 0 && (
        <Section title="Featured" testId="library-community-featured">
          <ul className="cp-features">{featured.map(item => <FeatureCard key={item.course.id} item={item} />)}</ul>
        </Section>
      )}
      <Section title="Subjects">
        <ul className="cp-subjects">
          {arranged.shelves.map(shelf => {
            const face = shelf.courses.find(item => isOfficial(item.site) && !FEATURED_IDS.includes(item.course.id)) ?? shelf.courses[0]!
            return (
              <li key={shelf.subject}>
                <a className={`cp-subject sx-lib-hue-${face.course.hue}`} {...link(paths.subject(shelf.subject))} data-testid={`community-subject-${shelf.subject}`}>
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
      {fresh.length > 0 && <Section title="New" {...door('courses')}><CourseRows courses={oncePerName(fresh).slice(0, 6)} /></Section>}
      <Section title="Bundles" {...door('bundles')}><BundleCards bundles={COMMUNITY_BUNDLES} /></Section>
      <Section title="Makers" {...door('makers')}><People makers={makers.slice(0, 6)} /></Section>
    </div>
  )
}

/** How many makers stand beside the subjects before the way to all of them. */
const FEW_MAKERS = 5

/** Every course, in a Modrinth-style 2-column browse layout: sticky subject & maker filters on the left, rich results on the right. */
function Courses({ query, onQuery, choice, onChoice }: TabProps) {
  const { paths } = useCommunity()
  const link = useLink()
  const makers = useMakers()
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)
  const arranged = useArranged(query, choice, order)
  const choose = (patch: Partial<CommunityChoice>) => onChoice({ ...choice, ...patch })
  const orderLabel = COMMUNITY_ORDERS.find(option => option.id === order)!.label
  const shownMakers = makers.filter((maker, i) => i < FEW_MAKERS || maker.name === choice.maker)

  return (
    <div className="cp-browse" data-testid="community-all">
      {/* Phone compact single-row horizontal subject chips + Find All Makers */}
      <div className="cp-phone-strip" role="group" aria-label="Filter by Subject">
        {arranged.groups[0]!.items.map(item => {
          const all = item.key === 'all'
          const on = all ? choice.subject === null : choice.subject === item.key
          return (
            <button
              key={item.key}
              type="button"
              className="sx-community-chip cp-phone-chip"
              aria-pressed={on}
              onClick={() => choose({ subject: all || on ? null : item.key })}
            >
              {all ? 'All Subjects' : item.label}
              {!all && <span className="sx-community-chip-count">{item.count}</span>}
            </button>
          )
        })}
        <a className="sx-community-chip cp-phone-chip cp-phone-makers-link" {...link(paths.place('makers'))}>
          Find All Makers
          <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
        </a>
      </div>

      {/* Desktop left filter rail (hidden on phone so 2+ courses appear above the fold) */}
      <aside className="cp-browse-rail" aria-label="Filter courses">
        <section className="cp-rail-card">
          <h2 className="cp-rail-title">Subjects</h2>
          <div className="cp-rail-list" role="group" aria-label="Subject">
            {arranged.groups[0]!.items.map(item => {
              const all = item.key === 'all'
              const on = all ? choice.subject === null : choice.subject === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  className="cp-rail-btn"
                  aria-pressed={on}
                  data-testid={`community-chip-${item.key}`}
                  onClick={() => choose({ subject: all || on ? null : item.key })}
                >
                  <span>{all ? 'All Subjects' : item.label}</span>
                  {!all && <span className="cp-rail-count">{item.count}</span>}
                </button>
              )
            })}
          </div>
        </section>

        {makers.length > 0 && (
          <section className="cp-rail-card">
            <h2 className="cp-rail-title">Makers</h2>
            <div className="cp-rail-list" role="group" aria-label="Made By">
              {shownMakers.map(maker => {
                const on = choice.maker === maker.name
                return (
                  <button
                    key={maker.name}
                    type="button"
                    className="cp-rail-btn cp-rail-maker"
                    aria-pressed={on}
                    onClick={() => choose({ maker: on ? null : maker.name })}
                  >
                    <span className="cp-rail-maker-left">
                      <Face name={maker.name} size={22} />
                      <span>{maker.name}</span>
                    </span>
                    <span className="cp-rail-count">{maker.courses.length}</span>
                  </button>
                )
              })}
              <a className="cp-rail-all" {...link(paths.place('makers'))} data-testid="community-all-makers">
                Find All Makers
                <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </div>
          </section>
        )}
      </aside>

      {/* Right results column */}
      <div className="cp-browse-main">
        <div className="cp-browse-bar">
          <span className="cp-browse-count">
            {countOf(arranged.shown.length, 'Course')}
            {choice.subject ? ` in ${choice.subject}` : ''}
            {choice.maker ? ` by ${choice.maker}` : ''}
          </span>
          <FilterMenu
            className="sx-tool-menu"
            icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
            triggerLabel={`Sort: ${orderLabel}`}
            triggerAriaLabel={`Sort: ${orderLabel}`}
            ariaLabel="Sort Courses"
            triggerTestId="community-sort"
            align="end"
            groups={[{
              label: 'Sort By',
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

        {arranged.shown.length === 0 ? (
          <Nothing query={query} onClear={() => { onChoice(NO_CHOICE); onQuery('') }} />
        ) : (
          <CourseRows courses={arranged.shown} />
        )}
      </div>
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
