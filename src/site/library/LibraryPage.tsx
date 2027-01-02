import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Play, Trash2 } from 'lucide-react'
import { OpenCourse } from '../course/OpenCourse'
import { lessonToFinishFirst, readCourse } from '../course/courseReading'
import { clearLeftLibrary, markLeftLibrary, setCourseEnabled, useSiteCourses, type SiteCourse } from '../courses'
import { courseIdFromLink } from '../courses/courseIds'
import { CourseBanner } from '../courseRow/CourseBanner'
import { SelectAction, SelectBar, countOf } from '../courseRow/SelectBar'
import { useSelecting } from '../courseRow/useSelecting'
import { useKept } from '../core/kept'
import { logInfo } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { courseColorVars, LessonSteps } from '../home/HomeDecor'
import { useOpenLesson } from '../home/useOpenLesson'
import { siteCourseToHomeItem } from '../home/homeData'
import { courseHas } from '../search/find'
import type { NavigateOptions } from '../shell/place'
import { Key } from '../ui/key'
import { Arrive } from '../ui/loading'
import { Tray } from '../ui/tray'
import { useMedia } from '../ui/useMedia'
import { CourseMenu } from './CourseMenu'
import { CourseRow, libraryTags } from './CourseRow'
import { canReadSavedLessons } from './libraryData'
import { ORDER_OPTIONS, readSavedOrder, saveOrder, type LibraryOrder } from './libraryModel'
import { NothingFound, UnreadableLibrary } from './LibraryStates'
import { Glide } from './Glide'
import { LibraryTools, LibraryTypes } from './LibraryTools'
import { MedalOverlay } from './medal/MedalOverlay'
import { courseWords, lessonCount } from './sections'
import { Beside } from './Standing'
import { NO_FILTERS, useLibraryVisit } from './useLibraryVisit'
import { WasItRight } from './WasItRight'
import { arrangeYours, readYourLessons, type YourLesson } from './yours'
import './library.css'

export interface LibraryPageProps {
  /** What a link asks for: ?course=id, ?subject=Science. */
  search: string
  onNavigate: (path: string, options?: NavigateOptions) => void
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

/**
 * Every course you have, in one list. Pressing a course opens it: beside the list where there is
 * room, and otherwise in a tray that comes up from behind the row of places, under a banner of the
 * course you were in. One press on its next lesson starts it.
 */
export function LibraryPage({ search, onNavigate, onNotice }: LibraryPageProps) {
  const { courses, available, saved, refresh, state } = useSiteCourses()
  const beside = useMedia('(min-width: 900px)')
  const { filters, justAddedId, choose } = useLibraryVisit(search, onNavigate)
  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [card, setCard] = useState<SiteCourse | null>(null)
  const startLesson = useOpenLesson(onNavigate)

  const [query, setQuery] = useKept('library.query', '')

  const now = useTimeOfVisit(courses)
  const lessons = useMemo(() => readYourLessons(courses, saved), [courses, saved])
  const yours = useMemo(
    () => arrangeYours({ lessons, filters, query, order, now, onChoose: choose }),
    [now, lessons, filters, query, order, choose],
  )
  const firstTime = state === 'here' && lessons.length === 0 && canReadSavedLessons()
  const addable = useMemo(() => readYourLessons(available.filter(course => !lessons.some(mine => mine.course.id === course.id)), []), [available, lessons])
  const searching = query.trim() !== ''
  // Nothing added yet: Syntax's own courses stand here instead, and starting one adds it. A search looks through them too.
  const offered = useMemo(
    () => (firstTime || (searching && yours.filterCount === 0) ? addable.filter(lesson => courseHas(lesson.site, query)) : []),
    [firstTime, searching, yours.filterCount, addable, query],
  )
  const own = yours.groups.length > 0 ? yours.groups : [{ id: 'shown', title: yours.bundle?.name ?? (searching ? 'Found' : 'Your Courses'), lessons: yours.shown }]
  const groups = [
    ...own,
    { id: 'offered', title: !searching ? 'Start With One of These' : firstTime ? 'Found' : 'Not in Your Library Yet', lessons: offered },
  ].filter(group => group.lessons.length > 0)
  const listed = groups.flatMap(group => group.lessons)
  const selectable = own.flatMap(group => group.lessons.map(lesson => lesson.course.id))
  const selecting = useSelecting(selectable)

  // Which course is open: the one last pressed, else the one last played. Over the list it can also be put away.
  const [pressed, setPressed] = useKept<string | null>('library.course', null)
  const [up, setUp] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const showing = useRef<string | null>(null)
  const show = useCallback((id: string) => {
    setPressed(id)
    setUp(true)
  }, [setPressed])
  const press = useCallback((id: string) => {
    if (showing.current === id) setUp(false)
    else show(id)
  }, [show])
  useAddressedCourse(search, onNavigate, show)
  // A page that is left puts its tray away.
  useEffect(() => () => setUp(false), [])
  const last = lessons.find(item => item.course.id === yours.lastPlayedId) ?? listed[0] ?? null
  // What is open stays open while the list is searched or narrowed beside it.
  const openLesson = [...lessons, ...offered].find(item => item.course.id === pressed) ?? last
  const openId = openLesson?.course.id ?? null
  const trayUp = up && !beside && !selecting.on && openId !== null
  showing.current = trayUp ? openId : null
  // The row that was pressed stays in sight over the tray, so the next one can be pressed from there.
  useEffect(() => {
    const row = trayUp && list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(openId)}"]`)
    if (!row) return
    const covered = row.getBoundingClientRect().bottom + 12 - (window.innerHeight - document.getElementById('library-open')!.offsetHeight)
    if (covered > 0) window.scrollBy({ top: covered, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  }, [trayUp, openId])
  /** The banner's course is not in the list as well, except while the list is searched, narrowed or selected from. */
  const first = !searching && !selecting.on && yours.filterCount === 0 && order === 'active' && state === 'here' ? last : null
  const banner = beside ? null : first
  const shown = groups
    .map(group => ({ ...group, lessons: group.lessons.filter(lesson => lesson !== banner) }))
    .filter(group => group.lessons.length > 0)
  const pickType = (subject: string | null) => {
    choose({ subject })
    if (!prefersReducedMotion()) list.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
  }

  const isYours = (id: string) => lessons.some(lesson => lesson.course.id === id)
  const rows = () => [...(list.current?.querySelectorAll<HTMLElement>('.sx-crow-press') ?? [])]
  const onListKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    const from = rows().indexOf(event.target as HTMLElement)
    if (event.key === 'Enter' && from >= 0 && beside && !selecting.on && (event.target as HTMLElement).dataset.courseId === openId) {
      event.preventDefault()
      return play(openId)
    }
    if (!step || from < 0) return
    event.preventDefault()
    const next = rows()[from + step]
    next?.focus()
    if (next && beside && !selecting.on) show(next.dataset.courseId!)
  }
  const onSearchKey = (key: 'enter' | 'down') => {
    const first = rows()[0]
    if (!first) return
    if (key === 'enter') show(first.dataset.courseId!)
    first.focus()
  }

  /** Out of the Library and nothing more: what you made is still in Create, and progress is kept for all of them. */
  const remove = (ids: readonly string[]) => {
    const gone = lessons.filter(lesson => ids.includes(lesson.course.id))
    if (gone.length === 0) return
    markLeftLibrary(...ids)
    selecting.stop()
    setUp(false)
    const who = gone.length === 1 ? gone[0]!.course.name : countOf(gone.length)
    const mine = gone.filter(lesson => lesson.origin !== 'syntax').length
    const kept = mine === gone.length ? `${mine === 1 ? 'It is' : 'They are'} still in Create.` : 'Your progress is kept.'
    logInfo('library', 'library.lesson_removed', `Took ${who} out of the Library.`, { courseIds: [...ids] })
    onNotice?.(`${who} left your Library. ${kept}`, () => clearLeftLibrary(...ids), 'Undo')
  }
  const start = (course: SiteCourse, lessonId: string) => {
    const first = lessonToFinishFirst(course, lessonId)
    if (first) return onNotice?.(`Finish Lesson ${first.number} and this one opens`)
    const lesson = course.lessons.find(item => item.id === lessonId)
    if (!lesson) return
    setUp(false)
    startLesson(siteCourseToHomeItem(course, isYours(course.id)), { id: lesson.id, name: lesson.name })
  }

  const play = (id: string) => {
    const site = listed.find(lesson => lesson.course.id === id)?.site
    const next = site && readCourse(site, { owned: isYours(id) }).next
    if (next) start(site, next.lessonId)
  }

  const opened = (lesson: YourLesson) => {
    const { site } = lesson
    const reading = readCourse(site, { owned: isYours(site.id) })
    return (
      <OpenCourse
        key={site.id}
        course={site}
        reading={reading}
        tags={libraryTags(lesson)}
        menu={isYours(site.id) && <CourseMenu name={site.name} mine={lesson.origin === 'you'} onChange={() => onNavigate(`/create?course=${encodeURIComponent(site.id)}`)} onRemove={() => remove([site.id])} />}
        after={
          reading.standing === 'finished' ? (
            <>
              <Key size="small" width="words" data-testid="open-course-card" onClick={() => setCard(site)}>See Your Card</Key>
              {lesson.madeWithAi && <WasItRight courseId={site.id} />}
            </>
          ) : reading.standing === 'turned-off' ? (
            <Key size="small" width="words" data-testid="open-course-turn-on" onClick={() => setCourseEnabled(site.id, true)}>Turn On</Key>
          ) : undefined
        }
        onLesson={lessonId => start(site, lessonId)}
      />
    )
  }

  const next = banner && readCourse(banner.site, { owned: isYours(banner.course.id) }).next
  const latest = useRef({ opened, play })
  latest.current = { opened, play }
  const ahead = useCallback((lesson: YourLesson) => latest.current.opened(lesson), [])
  const onStart = useCallback((id: string) => latest.current.play(id), [])

  const clear = () => {
    choose(NO_FILTERS)
    setQuery('')
  }

  return (
    <div className="sx-library" data-beside={beside || undefined} data-selecting={selecting.on || undefined} data-testid="page-library">
      <h1 className="sx-sr-only">Library</h1>
      <div className="sx-library-side">
        {banner && (
          <CourseBanner
            cover={banner.course}
            line={<>{banner.course.completedLessons > 0 && <LessonSteps total={banner.course.totalLessons} done={banner.course.completedLessons} />}{courseWords(banner, now) ?? lessonCount(banner.course.totalLessons)}</>}
            testId="library-banner"
            openTestId="library-banner-open"
            onOpen={() => show(banner.course.id)}
          >
            {next && (
              <Key tone="white" data-testid="library-banner-start" onClick={() => start(banner.site, next.lessonId)}>
                {next.word}
                <Play fill="currentColor" strokeWidth={0} aria-hidden="true" />
              </Key>
            )}
          </CourseBanner>
        )}
        <div className="sx-library-room">
        <LibraryTools
          query={query}
          onQuery={setQuery}
          onSearchKey={onSearchKey}
          narrowings={yours.narrowings}
          onClear={() => choose(NO_FILTERS)}
          sort={{ value: order, options: ORDER_OPTIONS, onPick: id => { setOrder(id as LibraryOrder); saveOrder(id as LibraryOrder) } }}
          onSelect={selectable.length > 0 && state === 'here' ? selecting.start : undefined}
          onNavigate={onNavigate}
        />
        {!selecting.on && !searching && <LibraryTypes types={yours.types} active={yours.filters.subject} oneLine={beside} onPick={pickType} />}
        <p className="sx-sr-only" role="status">{query.trim() || yours.filterCount > 0 || yours.filters.subject ? `${listed.length} ${listed.length === 1 ? 'Course' : 'Courses'}` : ''}</p>
        <div ref={list} className="sx-library-list" onKeyDown={onListKey} data-testid="library-list">
          {beside && openLesson && !selecting.on && state === 'here' && <Glide list={list} openId={openLesson.course.id} />}
          <Arrive state={state} label="Loading Your Library" testId="library-waiting" shape={LIST_SHAPE} onTryAgain={refresh}>{!canReadSavedLessons() ? (
            <UnreadableLibrary onTryAgain={refresh} />
          ) : listed.length === 0 ? (
            <NothingFound query={query} onClear={clear} />
          ) : (
            shown.map(group => (
              <section key={group.id} aria-labelledby={`library-group-${group.id}`} data-testid={`library-group-${group.id}`}>
                <h2 id={`library-group-${group.id}`} className="sx-library-heading">{group.title}</h2>
                <ul role="list">
                  {group.lessons.map(lesson => (
                    <CourseRow
                      key={lesson.course.id}
                      lesson={lesson}
                      words={courseWords(lesson, now, group.id)}
                      open={(beside ? !selecting.on : trayUp) && lesson.course.id === openId}
                      beside={beside}
                      justAdded={lesson.course.id === justAddedId}
                      selecting={selecting.on}
                      picked={selecting.has(lesson.course.id)}
                      onPress={press}
                      onStart={onStart}
                      onSelect={group.id === 'offered' ? undefined : selecting.toggle}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}</Arrive>
        </div>
        </div>
        <SelectBar selecting={selecting} total={selectable.length}>
          <SelectAction icon={<Trash2 size={17} strokeWidth={2.1} aria-hidden="true" />} danger disabled={selecting.chosen.length === 0} testId="select-remove" onPress={() => remove(selecting.chosen)}>Remove</SelectAction>
        </SelectBar>
      </div>
      {beside && <div className="sx-library-beside">{state === 'here' && <Beside listed={openLesson && !listed.includes(openLesson) ? [...listed, openLesson] : listed}openId={openId} ahead={ahead} opened={opened} />}</div>}
      {!beside && openLesson && (
        <Tray open={trayUp} onClose={() => setUp(false)} name={openLesson.course.name} shows={openLesson.course.id} id="library-open" testId="library-open" className="sx-course-colors sx-library-tray" style={courseColorVars(openLesson.course.hue)}>
          {opened(openLesson)}
        </Tray>
      )}
      {card && <MedalOverlay course={card} open celebrating={false} actionLabel="Done" onClose={() => setCard(null)} />}
    </div>
  )
}

/** The Library's own rows, empty, at their real size. */
const LIST_SHAPE = <ul className="sx-library-shape">{Array.from({ length: 7 }, (_, i) => <li key={i}><i className="sx-shape" /><b className="sx-shape" /><b className="sx-shape" /></li>)}</ul>

/**
 * The one time the whole list is worked out for: when the page is entered, when the tab is looked at again, and when the
 * courses change. Never by a timer, so no row moves from under a finger.
 */
function useTimeOfVisit(courses: readonly SiteCourse[]): number {
  const [now, setNow] = useState(() => Date.now())
  useLayoutEffect(() => {
    const look = () => {
      if (!document.hidden) setNow(Date.now())
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [courses])
  return now
}

/** A link can name the course to open: ?course=id. It is read once, then taken out of the address. */
function useAddressedCourse(search: string, onNavigate: LibraryPageProps['onNavigate'], open: (courseId: string) => void) {
  const act = useRef(open)
  act.current = open
  useLayoutEffect(() => {
    const words = new URLSearchParams(search)
    const id = courseIdFromLink(words.get('course'))
    if (!id) return
    act.current(id)
    words.delete('course')
    words.delete('lesson')
    onNavigate(`/library?${words.toString()}`, { replace: true, quiet: true })
  }, [search, onNavigate])
}
