import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation, useSearch } from 'wouter'
import { readCommunityCourses } from '../community/community'
import { OpenCourse } from '../course/OpenCourse'
import { lessonToFinishFirst, readCourse } from '../course/courseReading'
import { clearLeftLibrary, markLeftLibrary, setSiteExtensionEnabled, useSiteCourses, type SiteCourse } from '../courses'
import { useKept } from '../core/kept'
import { logInfo } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { useOpenLesson } from '../home/useOpenLesson'
import { siteCourseToHomeItem } from '../home/homeData'
import { courseHas } from '../search/find'
import { Part, Slot } from '../slots/Part'
import { Key } from '../ui/key'
import { Arrive } from '../ui/loading'
import { useMedia } from '../ui/useMedia'
import { CourseMenu } from './CourseMenu'
import { CourseRow, kindOf } from './CourseRow'
import { canReadSavedLessons } from './libraryData'
import { ORDER_OPTIONS, readSavedOrder, saveOrder, type LibraryOrder } from './libraryModel'
import { NothingFound, UnreadableLibrary } from './LibraryStates'
import { LibraryTools } from './LibraryTools'
import { MedalOverlay } from './medal/MedalOverlay'
import { NO_FILTERS, useLibraryVisit } from './useLibraryVisit'
import { useOffline } from './useOffline'
import { WasItRight } from './WasItRight'
import { arrangeYours, readYourLessons, type YourLesson } from './yours'
import './library.css'

export interface LibraryPageProps {
  onNavigate: (path: string) => void
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

/** Scrolls no further than it takes to see all of it, or its top when it is taller than the room. Safari's own scrollIntoView stops short right after another scroll. */
function bringIn(row: HTMLElement, behavior: ScrollBehavior) {
  const { top, bottom } = row.getBoundingClientRect()
  const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(row)
  const above = top - (parseFloat(scrollMarginTop) || 0)
  const below = bottom + (parseFloat(scrollMarginBottom) || 0) - window.innerHeight
  const by = above < 0 ? above : Math.min(above, Math.max(0, below))
  if (by) window.scrollBy({ top: by, behavior })
}

/**
 * Every course you have, in one list. Pressing a course opens it: under its own row where there is only room for the list,
 * beside the list where there is more. One press on its next lesson starts it.
 */
export function LibraryPage({ onNavigate, onNotice }: LibraryPageProps) {
  const { courses, available, extensions, refresh, state } = useSiteCourses()
  const isOffline = useOffline()
  const beside = useMedia('(min-width: 900px)')
  const { filters, justAddedId, choose } = useLibraryVisit()
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [card, setCard] = useState<SiteCourse | null>(null)
  const startLesson = useOpenLesson(onNavigate)
  const communityCourses = useMemo(readCommunityCourses, [])

  const [query, setQuery] = useKept('library.query', '')

  const lessons = useMemo(() => readYourLessons(courses, extensions), [courses, extensions])
  const yours = useMemo(
    () => arrangeYours({ lessons, filters, query, order, now: Date.now(), onChoose: choose }),
    [lessons, filters, query, order, choose],
  )
  const firstTime = state === 'here' && lessons.length === 0 && canReadSavedLessons()
  const addable = useMemo(() => readYourLessons(available.filter(course => !lessons.some(mine => mine.course.id === course.id)), []), [available, lessons])
  const searching = query.trim() !== ''
  // Nothing added yet: Syntax's own courses stand here instead, and starting one adds it. A search looks through them too.
  const offered = useMemo(
    () => (firstTime || (searching && yours.filterCount === 0) ? addable.filter(lesson => courseHas(lesson.site, query)) : []),
    [firstTime, searching, yours.filterCount, addable, query],
  )
  const own = yours.groups.length > 0 ? yours.groups : [{ state: 'shown', title: yours.bundle?.name ?? (searching ? 'Found' : 'Your Courses'), lessons: yours.shown }]
  const groups = [
    ...own,
    { state: 'offered', title: !searching ? 'Start With One of These' : firstTime ? 'Found' : 'Not in Your Library Yet', lessons: offered },
  ].filter(group => group.lessons.length > 0)
  const listed = groups.flatMap(group => group.lessons)

  // Which course is open: the one last pressed, else the one last played. In a narrow window it can also be shut.
  const [pressed, setPressed] = useKept<string | null>('library.course', null)
  const [shut, setShut] = useKept('library.shut', false)
  const list = useRef<HTMLDivElement>(null)
  /** The course that is about to open, and how far down the window its row was pressed; null when an address named it. */
  const opening = useRef<{ id: string; top: number | null } | null>(null)
  const rowOf = (id: string) => list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)
  const [asked, setAsked] = useState(0)
  useAddressedCourse(id => {
    opening.current = { id, top: null }
    setPressed(id)
    setShut(false)
    setAsked(n => n + 1)
  })
  const openLesson = (shut && !beside ? null : listed.find(item => item.course.id === (pressed ?? yours.lastPlayedId)) ?? listed[0]) ?? null
  const openId = openLesson?.course.id ?? null

  const latest = useRef({ openId, beside })
  latest.current = { openId, beside }
  const press = useCallback((id: string) => {
    const { openId, beside } = latest.current
    opening.current = beside || openId === id ? null : { id, top: rowOf(id)?.getBoundingClientRect().top ?? null }
    setShut(!beside && openId === id)
    setPressed(id)
  }, [])

  // The open course above it folds away as this one opens, so it is held where the finger is and then moves only as far as
  // it needs to be seen whole.
  useLayoutEffect(() => {
    const from = opening.current
    const row = from && from.top !== null && from.id === openId && rowOf(from.id)
    if (!row) return
    opening.current = null
    window.scrollBy({ top: row.getBoundingClientRect().top - from.top!, behavior: 'instant' })
    bringIn(row, prefersReducedMotion() ? 'instant' : 'smooth')
  }, [openId])
  // After the page has been put at its own depth (usePageDepth).
  useEffect(() => {
    const from = opening.current
    if (!from || from.top !== null || beside || from.id !== openId || state !== 'here') return
    opening.current = null
    const row = rowOf(from.id)
    if (row) bringIn(row, 'instant')
  }, [asked, openId, beside, state])

  const isYours = (id: string) => lessons.some(lesson => lesson.course.id === id)
  const rows = () => [...(list.current?.querySelectorAll<HTMLElement>('.sx-crow-press') ?? [])]
  const onListKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    const from = rows().indexOf(event.target as HTMLElement)
    if (!step || from < 0) return
    event.preventDefault()
    const next = rows()[from + step]
    next?.focus()
    if (next && beside) press(next.dataset.courseId!)
  }
  const onSearchKey = (key: 'enter' | 'down') => {
    const first = rows()[0]
    if (!first) return
    if (key === 'enter') press(first.dataset.courseId!)
    first.focus()
  }

  const remove = (course: SiteCourse) => {
    markLeftLibrary(course.id)
    logInfo('library', 'library.lesson_removed', `Removed "${course.name}" from the Library.`, { courseId: course.id })
    onNotice?.(`${course.name} removed. Your progress is kept.`, () => clearLeftLibrary(course.id), 'Undo')
  }
  const start = (course: SiteCourse, lessonId: string) => {
    const first = lessonToFinishFirst(course, lessonId)
    if (first) return onNotice?.(`Finish Lesson ${first.number} and this one opens`)
    const lesson = course.lessons.find(item => item.id === lessonId)
    if (lesson) startLesson(siteCourseToHomeItem(course, isYours(course.id)), { id: lesson.id, name: lesson.name })
  }

  const opened = (lesson: YourLesson) => {
    const { site } = lesson
    const reading = readCourse(site, { owned: isYours(site.id) })
    return (
      <OpenCourse
        key={site.id}
        id={`library-open-${site.id}`}
        course={site}
        reading={reading}
        inRow={!beside}
        line={kindOf(lesson)}
        menu={isYours(site.id) && <CourseMenu name={site.name} mine={lesson.origin === 'you'} onChange={() => onNavigate(`/create?course=${encodeURIComponent(site.id)}`)} onRemove={() => remove(site)} />}
        after={
          reading.standing === 'finished' ? (
            <>
              <Key size="small" width="words" data-testid="open-course-card" onClick={() => setCard(site)}>See Your Card</Key>
              {lesson.madeWithAi && <WasItRight courseId={site.id} />}
            </>
          ) : reading.standing === 'turned-off' ? (
            <Key size="small" width="words" data-testid="open-course-turn-on" onClick={() => setSiteExtensionEnabled(site.id, true)}>Turn On</Key>
          ) : undefined
        }
        onLesson={lessonId => start(site, lessonId)}
      />
    )
  }

  const model = { count: listed.length, total: lessons.length, activeState: yours.filters.progress, activeSubject: yours.filters.subject, searchValue: query }
  const elsewhere = searching ? communityCourses.filter(item => courseHas(item.site, query) && !listed.some(shown => shown.course.id === item.course.id) && !isYours(item.course.id)).length : 0
  const clear = () => {
    choose(NO_FILTERS)
    setQuery('')
  }

  return (
    <div className="sx-library" data-beside={beside || undefined} data-testid="page-library">
      <h1 className="sx-sr-only">Library</h1>
      <div className="sx-library-side">
        <Part id="library.strip@1" model={{ states: yours.states, subjects: yours.subjects, activeState: yours.filters.progress, activeSubject: yours.filters.subject, onSelect: progress => choose({ progress }) }}>
          <LibraryTools
            query={query}
            onQuery={setQuery}
            onSearchKey={onSearchKey}
            narrowings={yours.narrowings}
            onClear={() => choose(NO_FILTERS)}
            sort={{ value: order, options: ORDER_OPTIONS, onPick: id => { setOrder(id as LibraryOrder); saveOrder(id as LibraryOrder) } }}
            onNavigate={onNavigate}
          />
        </Part>
        <p className="sx-sr-only" role="status">{query.trim() || yours.filterCount > 0 ? `${listed.length} ${listed.length === 1 ? 'Course' : 'Courses'}` : ''}</p>
        <Slot id="library.before-grid@1" model={model} />
        <Part id="library.grid@1" model={model}>
          <div ref={list} className="sx-library-list" onKeyDown={onListKey} data-testid="library-list" >
            <Arrive state={state} label="Loading Your Library" testId="library-waiting" shape={LIST_SHAPE} onTryAgain={refresh}>{!canReadSavedLessons() ? (
              <UnreadableLibrary onTryAgain={refresh} />
            ) : listed.length === 0 ? (
              <NothingFound query={query} communityMatches={elsewhere} onSeeCommunity={() => onNavigate('/community')} onClear={clear} />
            ) : (
              groups.map(group => (
                <section key={group.state} aria-labelledby={`library-group-${group.state}`} data-testid={`library-group-${group.state}`}>
                  <h2 id={`library-group-${group.state}`} className="sx-library-heading">{group.title}</h2>
                  <ul role="list">
                    {group.lessons.map(lesson => (
                      <CourseRow
                        key={lesson.course.id}
                        lesson={lesson}
                        open={lesson.course.id === openId}
                        beside={beside}
                        isOffline={isOffline}
                        justAdded={lesson.course.id === justAddedId}
                        onPress={press}
                      >
                        {!beside && lesson.course.id === openId && opened(lesson)}
                      </CourseRow>
                    ))}
                  </ul>
                </section>
              ))
            )}</Arrive>
            {listed.length > 0 && elsewhere > 0 && (
              <button type="button" className="sx-library-elsewhere" data-testid="library-see-community" onClick={() => onNavigate('/community')}>
                {elsewhere} More on Community
              </button>
            )}
          </div>
        </Part>
      </div>
      {beside && <div className="sx-library-beside">{openLesson && state === 'here' && opened(openLesson)}</div>}
      {card && <MedalOverlay course={card} open celebrating={false} actionLabel="Done" onClose={() => setCard(null)} />}
    </div>
  )
}

/** The Library's own rows, empty, at their real size. */
const LIST_SHAPE = <ul className="sx-library-shape">{Array.from({ length: 7 }, (_, i) => <li key={i}><i className="sx-shape" /><b className="sx-shape" /><b className="sx-shape" /></li>)}</ul>

/** A link can name the course to open: ?course=id. It is read once, then taken out of the address. */
function useAddressedCourse(open: (courseId: string) => void) {
  const [location, setLocation] = useLocation()
  const search = useSearch()
  const here = location.split('?')[0] === '/library'
  const act = useRef(open)
  act.current = open
  useLayoutEffect(() => {
    const words = new URLSearchParams(search)
    const id = here ? words.get('course') : null
    if (!id) return
    act.current(id)
    words.delete('course')
    words.delete('lesson')
    const rest = words.toString()
    setLocation(rest ? `/library?${rest}` : '/library', { replace: true })
  }, [here, search, setLocation])
}
