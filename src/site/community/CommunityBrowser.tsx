import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CapsuleControl } from '../ui/tabs'
import { ArrowUpDown, UserRound } from 'lucide-react'
import { logDebug } from '../core/log'
import { truncateSearchQuote } from '../library/libraryModel'
import { useOffline } from '../library/useOffline'
import { FilterMenu } from '../ui/menu/FilterMenu'
import { Section } from '../ui/page'
import { SearchBox } from '../ui/searchBox'
import { usePhone } from '../ui/useMedia'
import { StateBlock } from '../ui/state'
import {
  arrangeCommunity,
  COMMUNITY_ORDERS,
  readCommunityOrder,
  readMakers,
  saveCommunityOrder,
  type CommunityChoice,
  type CommunityOrder,
} from './community'
import { BundleGrid, CourseTiles, FeaturedCards, MakerCards } from './CommunityLists'
import { CommunityFailed } from './CommunityStates'
import { useCommunity } from './communityHost'
import type { CommunityPlace } from './communityPath'
import './community.css'

const EVERYONE = 'everyone'

/** Which courses to show where the Library can be seen: all of them, only those to add, or only those added. */
type Have = 'all' | 'to-add' | 'added'

/** What was typed and chosen here, so coming back from a course finds the list as it was left. */
export interface KeptBrowse {
  query?: string
  choice?: CommunityChoice
  have?: Have
}

const SEARCH_WORDS: Record<CommunityPlace, string> = {
  discover: 'Search Community',
  courses: 'Search Courses',
  bundles: 'Search Bundles',
  makers: 'Search Makers',
}

/**
 * Community's lists: search as you type, a row of subjects, who made it, and an order. Discover opens on what is
 * featured and the bundles, then every course once under its subject, each saying whether it is in your Library. Courses, Bundles and
 * Makers are each a full list. `end` is what the place around it puts at the end of the search's row.
 */
export function CommunityBrowser({ view, end, kept = {} }: { view: CommunityPlace; end?: ReactNode; kept?: KeptBrowse }) {
  const { courses, failed, inLibrary, start } = useCommunity()
  const [have, setHave] = useState<Have>(kept.have ?? 'all')
  const isOffline = useOffline()
  // A phone's row holds three round buttons too, so the search's name is one word there.
  const isPhone = usePhone()
  const [query, setQuery] = useState(kept.query ?? '')
  const [choice, setChoice] = useState<CommunityChoice>(kept.choice ?? { subject: null, maker: null })
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)

  useEffect(() => {
    Object.assign(kept, { query, choice, have })
  }, [kept, query, choice, have])

  const choose = (patch: Partial<CommunityChoice>) => {
    logDebug('community', 'community.filter_changed', 'Changed the Community filters.', { ...patch })
    setChoice(current => ({ ...current, ...patch }))
  }
  const arranged = useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice, query, order, of: view === 'courses' || view === 'bundles' ? view : 'all', onChoose: choose }),
    [courses, inLibrary, choice, query, order, view],
  )
  const makers = useMemo(() => readMakers(courses), [courses])
  const [subjects, madeBy] = arranged.groups
  const narrowed = query.trim() !== '' || arranged.filterCount > 0
  // A search looks through everything, wherever it is typed; Bundles and Makers otherwise show only their own.
  const shows = {
    courses: view === 'discover' || view === 'courses',
    bundles: view === 'discover' || view === 'bundles',
    makers: view === 'makers',
  }
  const words = query.trim().toLowerCase()
  const shownMakers = makers.filter(maker => maker.name.toLowerCase().includes(words))
  const found =
    (shows.courses ? arranged.shown.length : 0) + (shows.bundles ? arranged.bundles.length : 0) + (view === 'makers' ? shownMakers.length : 0)
  const showEverything = () => {
    setChoice({ subject: null, maker: null })
    setQuery('')
  }
  const orderLabel = COMMUNITY_ORDERS.find(option => option.id === order)?.label ?? ''
  const makerLabel = choice.maker ?? 'Anyone'
  const shownCourses = have === 'added' ? arranged.alreadyHere : have === 'to-add' ? arranged.newToYou : arranged.shown
  const shelves = arranged.shelves.map(shelf => ({ ...shelf, courses: shelf.courses.filter(item => shownCourses.includes(item)) })).filter(shelf => shelf.courses.length > 0)
  // Choosing something swaps what is listed, and the new list fades in. The first one arrives with the page, and typing
  // narrows the list where it stands.
  const chosen = [choice.subject, choice.maker, order, have].join('|')
  const [arrivedWith] = useState(chosen)
  const [swapped, setSwapped] = useState(false)
  if (!swapped && chosen !== arrivedWith) setSwapped(true)

  return (
    <div className="sx-community" data-testid="community-browser">
      {/* With nothing to look through, there is nothing to search or narrow either. */}
      {courses.length > 0 && (
        <>
          <div className="sx-community-bar">
            <SearchBox className="sx-community-search" value={query} onChange={setQuery} label={isPhone ? 'Search' : SEARCH_WORDS[view]} testId="community-search" />
            {view !== 'makers' && (
              <>
                <FilterMenu
                  className="sx-tool-menu"
                  icon={<UserRound size={16} strokeWidth={2} aria-hidden="true" />}
                  triggerLabel={makerLabel}
                  triggerAriaLabel={`Made By: ${makerLabel}`}
                  filtered={choice.maker !== null}
                  ariaLabel="Made By"
                  triggerTestId="community-maker"
                  groups={[{
                    label: 'Made By',
                    value: choice.maker ?? EVERYONE,
                    options: [{ value: EVERYONE, label: 'Anyone' }, ...madeBy!.items.map(item => ({ value: item.key, label: item.label }))],
                    onSelect: (next: string) => choose({ maker: next === EVERYONE ? null : next }),
                    itemTestIdPrefix: 'community-maker',
                  }]}
                />
                <FilterMenu
                  className="sx-tool-menu"
                  icon={<ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />}
                  triggerLabel={orderLabel}
                  triggerAriaLabel={`Sort: ${orderLabel}`}
                  ariaLabel="Sort Community"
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
              </>
            )}
            {end}
          </div>

          {view !== 'makers' && (
            <div className="sx-community-chips" role="group" aria-label="Subject" data-testid="community-subjects">
              {subjects!.items.map(item => {
                const on = item.key === 'all' ? choice.subject === null : item.key === choice.subject
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="sx-community-chip"
                    aria-pressed={on}
                    data-testid={`community-subject-${item.key}`}
                    onClick={() => (item.key === 'all' ? choose({ subject: null }) : subjects!.onPick(item.key))}
                  >
                    {item.label}
                    <span className="sx-community-chip-count">{item.count}</span>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      <p className="sx-sr-only" role="status">
        {narrowed ? `${found} ${found === 1 ? 'Result' : 'Results'}` : ''}
      </p>

      {failed ? (
        <CommunityFailed />
      ) : courses.length === 0 ? (
        <StateBlock
          art="empty"
          title="Nothing on Community Yet"
          description="Courses people share will appear here. You can still make your own with Create."
          testId="community-empty"
        />
      ) : found === 0 ? (
        <StateBlock
          art="search"
          title={truncateSearchQuote(query) ? `Nothing Matches "${truncateSearchQuote(query)}"` : 'Nothing Matches These Filters'}
          description="Try fewer words, or show everything again."
          primaryAction={{ label: 'Show Everything', onClick: showEverything, testId: 'community-clear' }}
          testId="community-nothing"
        />
      ) : (
        <div key={chosen} className="sx-community-results" data-swapped={swapped || undefined}>
          {view === 'discover' && arranged.featured.length > 0 && (
            <Section title="Featured" testId="library-community-featured">
              <FeaturedCards courses={arranged.featured} />
            </Section>
          )}
          {shows.bundles && arranged.bundles.length > 0 && (
            <Section title="Bundles" hideTitle={view === 'bundles'} testId="library-community-bundles">
              <BundleGrid bundles={arranged.bundles} row={view === 'discover'} />
            </Section>
          )}
          {shows.makers && shownMakers.length > 0 && (
            <Section title="Makers" hideTitle testId="community-makers">
              <MakerCards makers={shownMakers} />
            </Section>
          )}
          {shows.courses && arranged.shown.length > 0 && (
            <Section
              title={arranged.shelves.length > 0 || !choice.subject ? 'All Courses' : choice.subject}
              hideTitle={view === 'courses' && !start}
              testId="library-community-courses"
              control={
                // Only where the Library can be seen; the website cannot see it.
                start && (
                  <CapsuleControl
                    size="small"
                    className="sx-community-have"
                    ariaLabel="Show"
                    testId="community-have"
                    value={have}
                    onChange={setHave}
                    choices={[
                      { value: 'all', label: 'All', count: arranged.shown.length },
                      { value: 'to-add', label: 'To Add', count: arranged.newToYou.length },
                      { value: 'added', label: 'Added', count: arranged.alreadyHere.length },
                    ]}
                  />
                )
              }
            >
              {shownCourses.length === 0 ? (
                <p className="sx-community-none" data-testid="community-have-none">
                  {have === 'added' ? 'None of these are in your Library yet.' : 'You have added every one of these.'}
                </p>
              ) : shelves.length > 0 ? (
                shelves.map(shelf => (
                  <Section key={shelf.subject} title={shelf.subject} size={view === 'courses' && !start ? undefined : 'small'} className="sx-community-shelf" testId={`community-shelf-${shelf.subject}`}>
                    <CourseTiles courses={shelf.courses} />
                  </Section>
                ))
              ) : (
                <CourseTiles courses={shownCourses} />
              )}
            </Section>
          )}
          <p className="sx-library-note" data-testid="library-community-note">
            {isOffline
              ? 'You are offline. These come with Syntax, so you can still add them.'
              : 'The bundles are samples for now. Courses made by other people arrive when the community opens.'}
          </p>
        </div>
      )}
    </div>
  )
}
