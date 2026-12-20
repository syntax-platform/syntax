// TRIAL ONLY (trial/community-browse). Two directions for Community's main page, the All Courses list, the Makers
// place and a maker's page. Never merged as it is.
import { useMemo, useState, type ReactNode } from 'react'
import { shelfOf } from '@syntax-platform/course'
import { ArrowRight, Check, ChevronDown, ChevronRight, Link2, SlidersHorizontal } from 'lucide-react'
import { isOfficial } from '../../courses'
import { OfficialMark } from '../../components/OfficialMark'
import { LessonPicture } from '../../pixelCards/LessonTile'
import { InitialPicture } from '../../profile/InitialPicture'
import { copyText } from '../../core/copyText'
import { IconButton } from '../../ui/action'
import { Key } from '../../ui/key'
import { pressLink, Section } from '../../ui/page'
import { SearchBox } from '../../ui/searchBox'
import { Sheet } from '../../ui/sheet'
import { StateBlock } from '../../ui/state'
import { usePhone } from '../../ui/useMedia'
import { COMMUNITY_BUNDLES } from '../bundles'
import {
  arrangeCommunity,
  COMMUNITY_ORDERS,
  countOf,
  readCommunityOrder,
  readMakers,
  saveCommunityOrder,
  type CommunityChoice,
  type CommunityCourse,
  type CommunityMaker,
  type CommunityOrder,
} from '../community'
import { BundleGrid, FeaturedCards } from '../CommunityLists'
import { useCommunity } from '../communityHost'
import { hueOf, mixMakers, routeQuery } from './trial'
import './trial.css'

type Have = 'all' | 'to-add' | 'added'

/** Each course name once: copies of the same course make a shelf look broken. */
const oncePerName = (list: readonly CommunityCourse[]) => list.filter((item, i) => list.findIndex(other => other.course.name === item.course.name) === i)

const subjectsOf = (maker: CommunityMaker) => [...new Set(maker.courses.map(item => shelfOf(item.course.subject)))]
const lessonsOf = (maker: CommunityMaker) => maker.courses.reduce((sum, item) => sum + item.course.totalLessons, 0)

function useGo() {
  const { go } = useCommunity()
  return (path: string) => ({ href: `#${path}`, onClick: (event: React.MouseEvent<HTMLAnchorElement>) => pressLink(event, () => go(path)) })
}

function useMakers() {
  const { courses } = useCommunity()
  return useMemo(() => readMakers(courses), [courses])
}

export function MakerFace({ name, size }: { name: string; size: number }) {
  return (
    <span className="cx-face" style={{ width: size, height: size }} aria-hidden="true">
      <InitialPicture name={name} colour={hueOf(name)} />
    </span>
  )
}

function Trail({ here }: { here: string }) {
  const { paths } = useCommunity()
  const link = useGo()
  return (
    <nav className="cx-trail" aria-label="Where You Are">
      <a {...link(paths.place('discover'))}>Community</a>
      <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
      <span aria-current="page">{here}</span>
    </nav>
  )
}

/** One course as a dense row: its picture, its name, who made it, its subject and size. Two links: the course and its maker. */
export function CourseLine({ item, wide = false, byline = true }: { item: CommunityCourse; wide?: boolean; byline?: boolean }) {
  const { paths, go, inLibrary, addCourse } = useCommunity()
  const link = useGo()
  const { course, site } = item
  const path = paths.course(course.id)
  const added = inLibrary.has(course.id)
  return (
    <li
      className="cx-line"
      data-wide={wide || undefined}
      data-added={added || undefined}
      data-testid={`community-line-${course.id}`}
      onClick={event => {
        if (!(event.target as Element).closest('a,button')) go(path)
      }}
    >
      <span className="cx-line-pic">
        <LessonPicture lesson={course} />
      </span>
      <span className="cx-line-words">
        <span className="cx-line-name">
          <a {...link(path)}>{course.name}</a>
          {isOfficial(site) && <OfficialMark size={15} />}
        </span>
        {wide && site.quietLine && <span className="cx-line-about">{site.quietLine}</span>}
        <span className="cx-line-facts">
          {byline && course.author && (
            <span>
              by <a className="cx-maker-link" {...link(paths.maker(course.author))}>{course.author}</a>
            </span>
          )}
          {course.subject && <span>{course.subject}</span>}
          <span>{countOf(course.totalLessons, 'Lesson')}</span>
        </span>
      </span>
      <span className="cx-line-end">
        {added ? (
          <span className="cx-added">
            <Check size={15} strokeWidth={2.6} aria-hidden="true" />
            Added
          </span>
        ) : wide ? (
          <Key size="small" width="words" tone="quiet" onClick={() => addCourse.run(site)}>
            {addCourse.label}
          </Key>
        ) : (
          <ChevronRight className="cx-line-go" size={18} strokeWidth={2} aria-hidden="true" />
        )}
      </span>
    </li>
  )
}

export function CourseLines({ courses, wide = false, byline = true }: { courses: readonly CommunityCourse[]; wide?: boolean; byline?: boolean }) {
  return (
    <ul className="cx-lines" data-wide={wide || undefined}>
      {courses.map(item => <CourseLine key={item.course.id} item={item} wide={wide} byline={byline} />)}
    </ul>
  )
}

/** A maker as a card: a strip of what they made on their colour, their picture over its edge, their name and counts. */
export function MakerCard({ maker }: { maker: CommunityMaker }) {
  const { paths } = useCommunity()
  const link = useGo()
  const shown = maker.courses.slice(0, 3)
  return (
    <a className={`cx-maker sx-lib-hue-${hueOf(maker.name)}`} {...link(paths.maker(maker.name))} data-testid={`community-maker-${maker.name}`}>
      <span className="cx-maker-strip" data-cards={shown.length} aria-hidden="true">
        {shown.map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
      </span>
      <span className="cx-maker-who">
        <MakerFace name={maker.name} size={52} />
        <span className="cx-maker-name">
          {maker.name}
          {maker.official && <OfficialMark size={15} />}
        </span>
        <span className="cx-maker-facts">
          {countOf(maker.courses.length, 'Course')} · {countOf(subjectsOf(maker).length, 'Subject')}
        </span>
      </span>
    </a>
  )
}

function MakerCards({ makers, row = false }: { makers: readonly CommunityMaker[]; row?: boolean }) {
  return (
    <ul className="cx-makers" data-row={row || undefined}>
      {makers.map(maker => (
        <li key={maker.name}>
          <MakerCard maker={maker} />
        </li>
      ))}
    </ul>
  )
}

/** A word to choose in a row of words, osu! style: the chosen one is bold and underlined. */
function Pick({ on, onClick, children, count }: { on: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button type="button" className="cx-pick" aria-pressed={on} onClick={onClick}>
      {children}
      {count !== undefined && <span className="cx-pick-count">{count}</span>}
    </button>
  )
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cx-frow" role="group" aria-label={label}>
      <span className="cx-frow-label">{label}</span>
      <div className="cx-frow-picks">{children}</div>
    </div>
  )
}

/** What the All Courses list has chosen, shared by both directions. */
function useChoice() {
  const { courses, inLibrary } = useCommunity()
  const first = routeQuery()
  const [query, setQuery] = useState('')
  const [choice, setChoice] = useState<CommunityChoice>({ subject: first.get('subject'), maker: first.get('maker') })
  const [order, setOrder] = useState<CommunityOrder>(readCommunityOrder)
  const [have, setHave] = useState<Have>('all')
  const choose = (patch: Partial<CommunityChoice>) => setChoice(current => ({ ...current, ...patch }))
  const arranged = useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice, query, order, of: 'courses', onChoose: choose }),
    [courses, inLibrary, choice, query, order],
  )
  const shown = have === 'added' ? arranged.alreadyHere : have === 'to-add' ? arranged.newToYou : arranged.shown
  const sort = (next: CommunityOrder) => {
    setOrder(next)
    saveCommunityOrder(next)
  }
  const clear = () => {
    setChoice({ subject: null, maker: null })
    setQuery('')
    setHave('all')
  }
  return { query, setQuery, choice, choose, order, sort, have, setHave, arranged, shown, clear }
}

function Nothing({ onClear }: { onClear: () => void }) {
  return (
    <StateBlock
      art="search"
      title="Nothing Matches These Filters"
      description="Try fewer words, or show every course again."
      primaryAction={{ label: 'Show Every Course', onClick: onClear, testId: 'community-clear' }}
      testId="community-nothing"
    />
  )
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Direction A: shelves on the main page and a way into everything at its foot; osu!'s rows of words to narrow a list. */
/* ------------------------------------------------------------------------------------------------------------------ */

export function DiscoverA({ end }: { end?: ReactNode }) {
  const { courses, paths, inLibrary, go } = useCommunity()
  const makers = useMakers()
  const [query, setQuery] = useState('')
  const isPhone = usePhone()
  const arranged = useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice: { subject: null, maker: null }, query, order: 'name', onChoose: () => {} }),
    [courses, inLibrary, query],
  )
  const words = query.trim().toLowerCase()
  const foundMakers = makers.filter(maker => maker.name.toLowerCase().includes(words))
  const link = useGo()
  return (
    <div className="cx-page sx-community" data-look="a" data-testid="community-discover">
      <div className="sx-community-bar">
        <SearchBox className="sx-community-search" value={query} onChange={setQuery} label={isPhone ? 'Search' : 'Search Courses and Makers'} testId="community-search" />
        {end}
      </div>
      {words ? (
        <SearchResults courses={arranged.shown} makers={foundMakers} onClear={() => setQuery('')} />
      ) : (
        <>
          {arranged.featured.length > 0 && (
            <Section title="Featured" testId="library-community-featured">
              <FeaturedCards courses={arranged.featured} />
            </Section>
          )}
          <Section title="Bundles" testId="library-community-bundles">
            <BundleGrid bundles={COMMUNITY_BUNDLES} row />
          </Section>
          {makers.length > 1 && (
            <Section title="Makers" href={`#${paths.place('makers')}`} onOpen={() => go(paths.place('makers'))} testId="community-makers-shelf">
              <MakerCards makers={makers.slice(0, 8)} row />
            </Section>
          )}
          <Section title="By Subject" testId="community-shelves">
            {arranged.shelves.map(shelf => (
              <Section
                key={shelf.subject}
                title={shelf.subject}
                size="small"
                className="cx-shelf"
                href={`#${paths.place('courses')}?subject=${encodeURIComponent(shelf.subject)}`}
                onOpen={() => go(`${paths.place('courses')}?subject=${encodeURIComponent(shelf.subject)}`)}
              >
                <ShelfRow courses={mixMakers(shelf.courses).slice(0, 8)} />
              </Section>
            ))}
          </Section>
          <SeeAllBanner />
        </>
      )}
    </div>
  )
}

function ShelfRow({ courses }: { courses: readonly CommunityCourse[] }) {
  const { paths, inLibrary } = useCommunity()
  const link = useGo()
  return (
    <ul className="cx-shelf-row">
      {courses.map(({ course, site }) => (
        <li key={course.id}>
          <div className={`cx-tile sx-lib-hue-${course.hue}`} data-added={inLibrary.has(course.id) || undefined}>
            <a className="cx-tile-pic" {...link(paths.course(course.id))} tabIndex={-1} aria-hidden="true">
              <LessonPicture lesson={course} />
              {inLibrary.has(course.id) && (
                <span className="cx-tile-added">
                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                  Added
                </span>
              )}
            </a>
            <a className="cx-tile-name" {...link(paths.course(course.id))}>{course.name}</a>
            {course.author && (
              <span className="cx-tile-by">
                <a className="cx-maker-link" {...link(paths.maker(course.author))}>{course.author}</a>
                {isOfficial(site) && <OfficialMark size={13} />}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function SearchResults({ courses, makers, onClear }: { courses: readonly CommunityCourse[]; makers: readonly CommunityMaker[]; onClear: () => void }) {
  if (courses.length === 0 && makers.length === 0) return <Nothing onClear={onClear} />
  return (
    <>
      {makers.length > 0 && (
        <Section title={countOf(makers.length, 'Maker')}>
          <MakerCards makers={makers} row />
        </Section>
      )}
      {courses.length > 0 && (
        <Section title={countOf(courses.length, 'Course')}>
          <CourseLines courses={courses} />
        </Section>
      )}
    </>
  )
}

function SeeAllBanner() {
  const { courses, paths } = useCommunity()
  const makers = useMakers()
  const link = useGo()
  const fan = courses.slice(0, 5)
  return (
    <a className="cx-seeall" {...link(paths.place('courses'))} data-testid="community-see-all">
      <span className="cx-seeall-fan" aria-hidden="true">
        {fan.map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
      </span>
      <span className="cx-seeall-words">
        <span className="cx-seeall-title">All Courses</span>
        <span className="cx-seeall-line">
          {countOf(courses.length, 'course')} from {countOf(makers.length, 'maker')}, in one list to search, narrow and sort.
        </span>
      </span>
      <span className="cx-seeall-key">
        See All Courses
        <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
      </span>
    </a>
  )
}

const MAKERS_SHOWN = 6

export function AllCoursesA({ end }: { end?: ReactNode }) {
  const { courses, start } = useCommunity()
  const makers = useMakers()
  const c = useChoice()
  const [allMakers, setAllMakers] = useState(false)
  const [subjects, madeBy] = c.arranged.groups
  const counted = new Map(madeBy!.items.map(item => [item.key, item.count]))
  const shownMakers = allMakers ? makers : makers.slice(0, MAKERS_SHOWN)
  // A maker chosen from further down stays in sight once the row is folded.
  if (!allMakers && c.choice.maker && !shownMakers.some(maker => maker.name === c.choice.maker)) shownMakers.push(makers.find(maker => maker.name === c.choice.maker)!)
  return (
    <div className="cx-page" data-look="a" data-testid="community-all">
      <Trail here="All Courses" />
      <header className="cx-head">
        <h1 className="cx-title">All Courses</h1>
        <p className="cx-lead">{countOf(courses.length, 'course')} from {countOf(makers.length, 'maker')}.</p>
        {end && <span className="cx-head-end">{end}</span>}
      </header>
      <div className="cx-panel">
        <SearchBox className="cx-panel-search" value={c.query} onChange={c.setQuery} label="Search Courses" testId="community-search" />
        <div className="cx-fgrid">
          <FilterRow label="Subject">
            {subjects!.items.map(item => {
              const on = item.key === 'all' ? c.choice.subject === null : item.key === c.choice.subject
              return (
                <Pick key={item.key} on={on} count={item.count} onClick={() => c.choose({ subject: item.key === 'all' || on ? null : item.key })}>
                  {item.key === 'all' ? 'Any' : item.label}
                </Pick>
              )
            })}
          </FilterRow>
          {makers.length > 1 && (
            <FilterRow label="Made By">
              <Pick on={c.choice.maker === null} onClick={() => c.choose({ maker: null })}>Anyone</Pick>
              {shownMakers.map(maker => (
                <Pick key={maker.name} on={c.choice.maker === maker.name} count={counted.get(maker.name)} onClick={() => c.choose({ maker: c.choice.maker === maker.name ? null : maker.name })}>
                  <MakerFace name={maker.name} size={20} />
                  {maker.name}
                  {maker.official && <OfficialMark size={13} />}
                </Pick>
              ))}
              {makers.length > MAKERS_SHOWN && (
                <button type="button" className="cx-more" aria-expanded={allMakers} onClick={() => setAllMakers(open => !open)}>
                  {allMakers ? 'Fewer' : `All ${makers.length} Makers`}
                  <ChevronDown size={15} strokeWidth={2.4} aria-hidden="true" />
                </button>
              )}
            </FilterRow>
          )}
          {start && (
            <FilterRow label="Show">
              <Pick on={c.have === 'all'} onClick={() => c.setHave('all')}>All</Pick>
              <Pick on={c.have === 'to-add'} count={c.arranged.newToYou.length} onClick={() => c.setHave('to-add')}>To Add</Pick>
              <Pick on={c.have === 'added'} count={c.arranged.alreadyHere.length} onClick={() => c.setHave('added')}>Added</Pick>
            </FilterRow>
          )}
          <FilterRow label="Sort">
            {COMMUNITY_ORDERS.map(option => (
              <Pick key={option.id} on={c.order === option.id} onClick={() => c.sort(option.id)}>{option.label}</Pick>
            ))}
          </FilterRow>
        </div>
      </div>
      <p className="cx-count" role="status">{countOf(c.shown.length, 'Course')}</p>
      {c.shown.length === 0 ? <Nothing onClear={c.clear} /> : <CourseLines courses={c.shown} />}
    </div>
  )
}

export function MakersPlace({ end }: { end?: ReactNode }) {
  const makers = useMakers()
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()
  const shown = makers.filter(maker => maker.name.toLowerCase().includes(words))
  return (
    <div className="cx-page" data-testid="community-makers">
      <Trail here="Makers" />
      <header className="cx-head">
        <h1 className="cx-title">Makers</h1>
        <p className="cx-lead">Everyone who shares courses on Community: {countOf(makers.length, 'maker')}.</p>
        {end && <span className="cx-head-end">{end}</span>}
      </header>
      <div className="sx-community-bar">
        <SearchBox className="sx-community-search" value={query} onChange={setQuery} label="Search Makers" testId="community-search" />
      </div>
      {shown.length === 0 ? <Nothing onClear={() => setQuery('')} /> : <MakerCards makers={shown} />}
    </div>
  )
}

/** The maker's head, after the Profile's: a banner in their colour with what they made in it, their picture over its edge. */
function MakerHead({ maker }: { maker: CommunityMaker }) {
  const { notice } = useCommunity()
  const copyLink = () =>
    void copyText(window.location.href, 'community').then(result => notice(result === 'copied' ? 'Link copied' : 'The link could not be copied. Copy it from the address bar.'))
  const stats: Array<[number, string]> = [
    [maker.courses.length, maker.courses.length === 1 ? 'Course' : 'Courses'],
    [subjectsOf(maker).length, subjectsOf(maker).length === 1 ? 'Subject' : 'Subjects'],
    [lessonsOf(maker), 'Lessons'],
    [maker.bundles.length, maker.bundles.length === 1 ? 'Bundle' : 'Bundles'],
  ]
  return (
    <header className={`cx-mhead sx-lib-hue-${hueOf(maker.name)}`}>
      <div className="cx-mhead-banner" aria-hidden="true">
        <span className="cx-mhead-shelf">
          {maker.courses.slice(0, 4).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
        </span>
      </div>
      <div className="cx-mhead-who">
        <span className="cx-mhead-face">
          <InitialPicture name={maker.name} colour={hueOf(maker.name)} />
        </span>
        <div className="cx-mhead-words">
          <h1 className="cx-mhead-name">
            {maker.name}
            {maker.official && <OfficialMark size={22} />}
          </h1>
          <p className="cx-mhead-about">{maker.official ? 'The courses that come with Syntax, made by the people who build it.' : 'Shares courses on Community.'}</p>
        </div>
        <IconButton aria-label="Copy Link" title="Copy Link" onClick={copyLink} className="cx-mhead-copy">
          <Link2 size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
      </div>
      <dl className="cx-stats">
        {stats.filter(([n]) => n > 0).map(([n, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}

function Counted({ title, count }: { title: string; count: number }) {
  return (
    <>
      {title}
      <span className="cx-pill">{count}</span>
    </>
  )
}

export function MakerPageA({ id }: { id: string }) {
  const maker = useMakers().find(item => item.name === id)
  if (!maker) return null
  const bySubject = subjectsOf(maker).map(subject => ({ subject, courses: maker.courses.filter(item => shelfOf(item.course.subject) === subject) }))
  return (
    <article className="cx-page" data-testid="community-maker-page">
      <Trail here="Makers" />
      <MakerHead maker={maker} />
      {maker.bundles.length > 0 && (
        <Section title={(<Counted title="Bundles" count={maker.bundles.length} />) as never}>
          <BundleGrid bundles={maker.bundles} row />
        </Section>
      )}
      {bySubject.map(group => (
        <Section key={group.subject} title={(<Counted title={group.subject} count={group.courses.length} />) as never}>
          <CourseLines courses={group.courses} byline={false} />
        </Section>
      ))}
    </article>
  )
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Direction B: three ways in at the top of the main page; a side column of filters, as on Modrinth, and wide rows.   */
/* ------------------------------------------------------------------------------------------------------------------ */

export function DiscoverB({ end }: { end?: ReactNode }) {
  const { courses, paths, inLibrary } = useCommunity()
  const makers = useMakers()
  const [query, setQuery] = useState('')
  const isPhone = usePhone()
  const link = useGo()
  const arranged = useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice: { subject: null, maker: null }, query, order: 'name', onChoose: () => {} }),
    [courses, inLibrary, query],
  )
  const words = query.trim().toLowerCase()
  const foundMakers = makers.filter(maker => maker.name.toLowerCase().includes(words))
  return (
    <div className="cx-page" data-look="b" data-testid="community-discover">
      <p className="cx-count-line">
        {countOf(courses.length, 'course')} from {countOf(makers.length, 'maker')}, free to add.
      </p>
      <div className="sx-community-bar cx-bigbar">
        <SearchBox className="sx-community-search" value={query} onChange={setQuery} label={isPhone ? 'Search' : 'Search Courses and Makers'} testId="community-search" />
        {end}
      </div>
      {words ? (
        <SearchResults courses={arranged.shown} makers={foundMakers} onClear={() => setQuery('')} />
      ) : (
        <>
          <ul className="cx-ways">
            <li>
              <a className="cx-way sx-lib-hue-blue" {...link(paths.place('courses'))}>
                <span className="cx-way-art cx-way-fan" aria-hidden="true">
                  {courses.slice(0, 3).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
                </span>
                <span className="cx-way-name">All Courses</span>
                <span className="cx-way-count">{courses.length}</span>
              </a>
            </li>
            <li>
              <a className="cx-way sx-lib-hue-orange" {...link(paths.place('bundles'))}>
                <span className="cx-way-art cx-way-fan" aria-hidden="true">
                  {COMMUNITY_BUNDLES.slice(0, 2).flatMap(bundle => courses.find(item => item.course.id === bundle.courseIds[1]) ?? []).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
                </span>
                <span className="cx-way-name">Bundles</span>
                <span className="cx-way-count">{COMMUNITY_BUNDLES.length}</span>
              </a>
            </li>
            <li>
              <a className="cx-way sx-lib-hue-violet" {...link(paths.place('makers'))}>
                <span className="cx-way-art cx-way-faces" aria-hidden="true">
                  {makers.slice(0, 4).map(maker => <MakerFace key={maker.name} name={maker.name} size={44} />)}
                </span>
                <span className="cx-way-name">Makers</span>
                <span className="cx-way-count">{makers.length}</span>
              </a>
            </li>
          </ul>
          {arranged.featured.length > 0 && (
            <Section title="Featured" testId="library-community-featured">
              <FeaturedCards courses={arranged.featured} />
            </Section>
          )}
          <Section title="Bundles" testId="library-community-bundles">
            <BundleGrid bundles={COMMUNITY_BUNDLES} row />
          </Section>
          <div className="cx-columns">
            {arranged.shelves.map(shelf => (
              <section key={shelf.subject} className="cx-column" aria-label={shelf.subject}>
                <h2 className="cx-column-head">
                  <a {...link(`${paths.place('courses')}?subject=${encodeURIComponent(shelf.subject)}`)}>
                    {shelf.subject}
                    <span className="cx-pill">{shelf.courses.length}</span>
                    <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
                  </a>
                </h2>
                <CourseLines courses={mixMakers(shelf.courses).slice(0, 4)} />
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function SideFilters({ c }: { c: ReturnType<typeof useChoice> }) {
  const { start } = useCommunity()
  const makers = useMakers()
  const [find, setFind] = useState('')
  const [allMakers, setAllMakers] = useState(false)
  const [subjects, madeBy] = c.arranged.groups
  const counted = new Map(madeBy!.items.map(item => [item.key, item.count]))
  const words = find.trim().toLowerCase()
  const matching = makers.filter(maker => maker.name.toLowerCase().includes(words))
  const shown = words || allMakers ? matching : matching.slice(0, MAKERS_SHOWN)
  return (
    <div className="cx-side">
      <section className="cx-side-group" aria-label="Subject">
        <h2>Subject</h2>
        {subjects!.items.filter(item => item.key !== 'all').map(item => {
          const on = item.key === c.choice.subject
          return (
            <button key={item.key} type="button" className="cx-check" aria-pressed={on} onClick={() => c.choose({ subject: on ? null : item.key })}>
              <span className="cx-check-box">{on && <Check size={13} strokeWidth={3.2} aria-hidden="true" />}</span>
              <span className="cx-check-label">{item.label}</span>
              <span className="cx-check-count">{item.count}</span>
            </button>
          )
        })}
      </section>
      {makers.length > 1 && (
        <section className="cx-side-group" aria-label="Made By">
          <h2>Made By</h2>
          {makers.length > MAKERS_SHOWN && <SearchBox className="cx-side-find" value={find} onChange={setFind} label="Find a Maker" testId="community-find-maker" />}
          {shown.map(maker => {
            const on = maker.name === c.choice.maker
            return (
              <button key={maker.name} type="button" className="cx-check" aria-pressed={on} onClick={() => c.choose({ maker: on ? null : maker.name })}>
                <span className="cx-check-box">{on && <Check size={13} strokeWidth={3.2} aria-hidden="true" />}</span>
                <MakerFace name={maker.name} size={22} />
                <span className="cx-check-label">
                  {maker.name}
                  {maker.official && <OfficialMark size={13} />}
                </span>
                <span className="cx-check-count">{counted.get(maker.name) ?? 0}</span>
              </button>
            )
          })}
          {!words && makers.length > MAKERS_SHOWN && (
            <button type="button" className="cx-more" aria-expanded={allMakers} onClick={() => setAllMakers(open => !open)}>
              {allMakers ? 'Show Fewer' : `Show All ${makers.length}`}
              <ChevronDown size={15} strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </section>
      )}
      {start && (
        <section className="cx-side-group" aria-label="In Your Library">
          <h2>In Your Library</h2>
          {([['to-add', 'Not Added Yet', c.arranged.newToYou.length], ['added', 'Added', c.arranged.alreadyHere.length]] as const).map(([value, label, count]) => {
            const on = c.have === value
            return (
              <button key={value} type="button" className="cx-check" aria-pressed={on} onClick={() => c.setHave(on ? 'all' : value)}>
                <span className="cx-check-box">{on && <Check size={13} strokeWidth={3.2} aria-hidden="true" />}</span>
                <span className="cx-check-label">{label}</span>
                <span className="cx-check-count">{count}</span>
              </button>
            )
          })}
        </section>
      )}
    </div>
  )
}

export function AllCoursesB({ end }: { end?: ReactNode }) {
  const { courses } = useCommunity()
  const makers = useMakers()
  const c = useChoice()
  const isPhone = usePhone()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const chosen = [c.choice.subject, c.choice.maker, c.have !== 'all' ? c.have : null].filter(Boolean).length
  return (
    <div className="cx-page" data-look="b" data-testid="community-all">
      <Trail here="All Courses" />
      <header className="cx-head">
        <h1 className="cx-title">All Courses</h1>
        <p className="cx-lead">{countOf(courses.length, 'course')} from {countOf(makers.length, 'maker')}.</p>
        {end && <span className="cx-head-end">{end}</span>}
      </header>
      <div className="cx-split">
        {!isPhone && (
          <aside className="cx-split-side" aria-label="Filters">
            <SideFilters c={c} />
          </aside>
        )}
        <div className="cx-split-main">
          <div className="cx-toolbar">
            <SearchBox className="cx-toolbar-search" value={c.query} onChange={c.setQuery} label={isPhone ? 'Search' : 'Search Courses'} testId="community-search" />
            {isPhone && (
              <button type="button" className="cx-filters-button" onClick={() => setFiltersOpen(true)}>
                <SlidersHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
                Filters
                {chosen > 0 && <span className="cx-pill">{chosen}</span>}
              </button>
            )}
          </div>
          <div className="cx-toolbar-row">
            <p className="cx-count" role="status">{countOf(c.shown.length, 'Course')}</p>
            <div className="cx-sorts" role="group" aria-label="Sort">
              {COMMUNITY_ORDERS.map(option => (
                <Pick key={option.id} on={c.order === option.id} onClick={() => c.sort(option.id)}>{option.label}</Pick>
              ))}
            </div>
          </div>
          {c.shown.length === 0 ? <Nothing onClear={c.clear} /> : <CourseLines courses={c.shown} wide />}
        </div>
      </div>
      {isPhone && (
        <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" testId="community-filters">
          <SideFilters c={c} />
        </Sheet>
      )}
    </div>
  )
}

export function MakerPageB({ id }: { id: string }) {
  const maker = useMakers().find(item => item.name === id)
  const [tab, setTab] = useState<'courses' | 'bundles'>('courses')
  if (!maker) return null
  return (
    <article className="cx-page" data-testid="community-maker-page">
      <Trail here="Makers" />
      <div className="cx-split cx-split-maker">
        <aside className={`cx-mcard sx-lib-hue-${hueOf(maker.name)}`} aria-label="About">
          <span className="cx-mcard-band" aria-hidden="true" />
          <span className="cx-mcard-face">
            <InitialPicture name={maker.name} colour={hueOf(maker.name)} />
          </span>
          <h1 className="cx-mcard-name">
            {maker.name}
            {maker.official && <OfficialMark size={20} />}
          </h1>
          <p className="cx-mcard-about">{maker.official ? 'The courses that come with Syntax, made by the people who build it.' : 'Shares courses on Community.'}</p>
          <dl className="cx-mcard-stats">
            <div><dt>Courses</dt><dd>{maker.courses.length}</dd></div>
            <div><dt>Lessons</dt><dd>{lessonsOf(maker)}</dd></div>
            <div><dt>Subjects</dt><dd>{subjectsOf(maker).length}</dd></div>
          </dl>
          <ul className="cx-mcard-tags">{subjectsOf(maker).map(subject => <li key={subject}>{subject}</li>)}</ul>
        </aside>
        <div className="cx-split-main">
          {maker.bundles.length > 0 && (
            <div className="cx-tabs" role="tablist" aria-label="What They Made">
              <button type="button" role="tab" aria-selected={tab === 'courses'} onClick={() => setTab('courses')}>
                Courses <span className="cx-pill">{maker.courses.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={tab === 'bundles'} onClick={() => setTab('bundles')}>
                Bundles <span className="cx-pill">{maker.bundles.length}</span>
              </button>
            </div>
          )}
          {tab === 'bundles' && maker.bundles.length > 0 ? (
            <BundleGrid bundles={maker.bundles} />
          ) : (
            subjectsOf(maker).map(subject => {
              const group = maker.courses.filter(item => shelfOf(item.course.subject) === subject)
              return (
                <section key={subject} className="cx-mgroup" aria-label={subject}>
                  <h2 className="cx-mgroup-head">
                    {subject}
                    <span className="cx-pill">{group.length}</span>
                  </h2>
                  <CourseLines courses={group} wide byline={false} />
                </section>
              )
            })
          )}
        </div>
      </div>
    </article>
  )
}


/* ------------------------------------------------------------------------------------------------------------------ */
/* Direction C: the main page, rethought. A search with the way into everything beside it, two featured courses big    */
/* and in colour, the subjects as doors, what is new, then bundles and makers. Short, picture led, one idea per band.   */
/* ------------------------------------------------------------------------------------------------------------------ */

export function DiscoverC({ end }: { end?: ReactNode }) {
  const { courses, paths, inLibrary, go } = useCommunity()
  const makers = useMakers()
  const [query, setQuery] = useState('')
  const isPhone = usePhone()
  const link = useGo()
  const arranged = useMemo(
    () => arrangeCommunity({ courses, inLibrary, choice: { subject: null, maker: null }, query, order: 'newest', onChoose: () => {} }),
    [courses, inLibrary, query],
  )
  const words = query.trim().toLowerCase()
  const foundMakers = makers.filter(maker => maker.name.toLowerCase().includes(words))
  const newest = oncePerName(mixMakers([...arranged.shown].reverse())).slice(0, 10)
  const all = paths.place('courses')
  const bundleCovers = (COMMUNITY_BUNDLES[1] ?? COMMUNITY_BUNDLES[0])?.courseIds.flatMap(id => courses.find(item => item.course.id === id) ?? []) ?? []
  return (
    <div className="cx-page cx-front" data-look="c" data-testid="community-discover">
      <div className="cx-front-bar">
        <SearchBox className="cx-front-search" value={query} onChange={setQuery} label={isPhone ? 'Search' : 'Search Courses and Makers'} testId="community-search" />
        {end}
      </div>
      {words ? (
        <SearchResults courses={arranged.shown} makers={foundMakers} onClear={() => setQuery('')} />
      ) : (
        <>
          <ul className="cx-ways">
            <li>
              <a className="cx-way sx-lib-hue-blue" {...link(all)} data-testid="community-see-all">
                <span className="cx-way-art cx-way-fan" aria-hidden="true">
                  {oncePerName(courses).slice(0, 3).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
                </span>
                <span className="cx-way-name">All Courses</span>
                <span className="cx-way-count">{courses.length}</span>
              </a>
            </li>
            <li>
              <a className="cx-way sx-lib-hue-orange" {...link(paths.place('bundles'))}>
                <span className="cx-way-art cx-way-fan" aria-hidden="true">
                  {bundleCovers.map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
                </span>
                <span className="cx-way-name">Bundles</span>
                <span className="cx-way-count">{COMMUNITY_BUNDLES.length}</span>
              </a>
            </li>
            <li>
              <a className="cx-way sx-lib-hue-violet" {...link(paths.place('makers'))}>
                <span className="cx-way-art cx-way-faces" aria-hidden="true">
                  {makers.slice(0, 4).map(maker => <MakerFace key={maker.name} name={maker.name} size={isPhone ? 34 : 48} />)}
                </span>
                <span className="cx-way-name">Makers</span>
                <span className="cx-way-count">{makers.length}</span>
              </a>
            </li>
          </ul>
          {arranged.featured.length > 0 && (
            <Section title="Featured" testId="library-community-featured">
              <ul className="cx-spots">
                {arranged.featured.map(item => <li key={item.course.id}><Spotlight item={item} /></li>)}
              </ul>
            </Section>
          )}
          <Section title="Subjects" testId="community-subjects">
            <ul className="cx-doors">
              {arranged.shelves.map(shelf => {
                const path = `${all}?subject=${encodeURIComponent(shelf.subject)}`
                const shown = oncePerName(shelf.courses)
                return (
                  <li key={shelf.subject}>
                    <a className={`cx-door sx-lib-hue-${shown[0]?.course.hue ?? 'neutral'}`} {...link(path)}>
                      <span className="cx-door-fan" aria-hidden="true">
                        {shown.slice(0, 3).map(item => <LessonPicture key={item.course.id} lesson={item.course} />)}
                      </span>
                      <span className="cx-door-name">{shelf.subject}</span>
                      <span className="cx-door-count">{countOf(shelf.courses.length, 'Course')}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Section>
          <Section title="New on Community" testId="community-new">
            <ShelfRow courses={newest} />
          </Section>
          <Section title="Makers" href={`#${paths.place('makers')}`} onOpen={() => go(paths.place('makers'))} testId="community-people">
            <ul className="cx-people">
              {makers.slice(0, 12).map(maker => (
                <li key={maker.name}>
                  <a className="cx-person" {...link(paths.maker(maker.name))}>
                    <MakerFace name={maker.name} size={isPhone ? 64 : 80} />
                    <span className="cx-person-name">
                      {maker.name}
                      {maker.official && <OfficialMark size={13} />}
                    </span>
                    <span className="cx-person-facts">{countOf(maker.courses.length, 'Course')}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  )
}

/** One featured course, big and in its own colour: its picture moving, what it is, who made it, and the key to add it. */
function Spotlight({ item }: { item: CommunityCourse }) {
  const { paths, inLibrary, addCourse } = useCommunity()
  const link = useGo()
  const { course, site } = item
  const added = inLibrary.has(course.id)
  return (
    <article className={`cx-spot sx-lib-hue-${course.hue}`} data-added={added || undefined}>
      <a className="cx-spot-pic" {...link(paths.course(course.id))} tabIndex={-1} aria-hidden="true">
        <LessonPicture lesson={course} size="large" />
      </a>
      <div className="cx-spot-words">
        <h2 className="cx-spot-name">
          <a {...link(paths.course(course.id))}>{course.name}</a>
        </h2>
        <p className="cx-spot-line">{site.quietLine}</p>
        <p className="cx-spot-facts">
          {course.author && (
            <span>
              by <a className="cx-maker-link" {...link(paths.maker(course.author))}>{course.author}</a>
              {isOfficial(site) && <OfficialMark size={14} />}
            </span>
          )}
          <span>{countOf(course.totalLessons, 'Lesson')}</span>
        </p>
        <div className="cx-spot-act">
          {added ? (
            <span className="cx-added">
              <Check size={15} strokeWidth={2.6} aria-hidden="true" />
              In Your Library
            </span>
          ) : (
            <Key size="small" width="words" onClick={() => addCourse.run(site)}>
              {addCourse.label}
            </Key>
          )}
        </div>
      </div>
    </article>
  )
}
