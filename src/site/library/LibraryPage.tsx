import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { OpenCourse } from '../course/OpenCourse'
import { lessonToFinishFirst, readCourse } from '../course/courseReading'
import { clearLeftLibrary, markLeftLibrary, setCourseEnabled, useSiteCourses, type SiteCourse } from '../courses'
import { courseIdFromLink } from '../courses/courseIds'
import { SelectAction, SelectBar, countOf } from '../courseRow/SelectBar'
import { useSelecting } from '../courseRow/useSelecting'
import { useEscape } from '../core/escape'
import { useKept } from '../core/kept'
import { logInfo } from '../core/log'
import { prefersReducedMotion } from '../core/theme/reducedMotion'
import { courseColorVars } from '../home/HomeDecor'
import { useOpenLesson } from '../home/useOpenLesson'
import { siteCourseToHomeItem } from '../home/homeData'
import { goBack, type NavigateOptions } from '../shell/place'
import { Key } from '../ui/key'
import { ConfirmDialog } from '../ui/dialog'
import { Arrive } from '../ui/loading'
import { onceWindowsAreShut } from '../ui/sheet/pileHost'
import { Tray } from '../ui/tray'
import { useMedia } from '../ui/useMedia'
import { CourseMenu } from './CourseMenu'
import { CourseRow, libraryTags } from './CourseRow'
import { FirstCourse } from './FirstCourse'
import { Fold } from './Fold'
import { fly, glide, scrollerOf } from './moves'
import { Glide } from './Glide'
import { canReadSavedLessons } from './libraryData'
import { UnreadableLibrary } from './LibraryStates'
import { LibraryTop } from './LibraryTop'
import { MedalOverlay } from './medal/MedalOverlay'
import { courseWords, shelvesOf } from './sections'
import { Beside } from './Standing'
import { useLibraryVisit } from './useLibraryVisit'
import { readShowsAll, saveShowsAll } from './view'
import { WasItRight } from './WasItRight'
import { inSubject, readYourLessons, subjectsOf, type YourLesson } from './yours'
import './library.css'

export interface LibraryPageProps {
  /** What a link asks for: ?course=id, ?subject=Science. */
  search: string
  onNavigate: (path: string, options?: NavigateOptions) => void
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

/**
 * The course you were doing, then the few you had in your hands lately and the rest, under headings that open and shut. Or, chosen under
 * More, all of them as icons over the whole page. Pressing a course opens it: beside the list where there is room, over
 * the icons, and in a hand in a tray that comes up from behind the row of places.
 */
export function LibraryPage({ search, onNavigate, onNotice }: LibraryPageProps) {
  const { courses, available, saved, refresh, state } = useSiteCourses()
  const wide = useMedia('(min-width: 900px)')
  const [showsAll, setShowsAll] = useState(readShowsAll)
  const beside = wide && !showsAll
  const { subject: wanted, justAddedId, choose } = useLibraryVisit(search, onNavigate)
  const [card, setCard] = useState<SiteCourse | null>(null)
  const startLesson = useOpenLesson(onNavigate)

  const now = useTimeOfVisit(courses)
  const lessons = useMemo(() => readYourLessons(courses, saved), [courses, saved])
  const firstTime = state === 'here' && lessons.length === 0 && canReadSavedLessons()
  // Nothing added yet: Syntax's own courses stand here instead, and starting one adds it.
  const offered = useMemo(() => (firstTime ? readYourLessons(available, []) : []), [firstTime, available])
  const subjects = useMemo(() => subjectsOf(lessons), [lessons])
  // A subject whose last course is gone no longer holds anything back.
  const subject = wanted && subjects.includes(wanted) ? wanted : null
  const { first, near, older, finished } = useMemo(() => shelvesOf(inSubject(lessons, subject), now), [lessons, subject, now])
  const last = useMemo(() => shelvesOf(lessons, now).first, [lessons, now]) ?? offered[0] ?? lessons[0] ?? null
  const unfinished = first ? [first, ...near, ...older] : older
  const listed = [...unfinished, ...finished, ...offered]
  // Choosing what to remove is a step of its own in the address, so the browser's and the phone's Back leads out of it.
  const removing = new URLSearchParams(search).has('remove')
  const leave = useCallback(() => goBack(() => onNavigate('/library', { replace: true, quiet: true })), [onNavigate])
  const selecting = useSelecting(listed.filter(lesson => !offered.includes(lesson)).map(lesson => lesson.course.id), {
    on: removing && lessons.length > 0,
    start: () => onceWindowsAreShut(() => onNavigate('/library?remove', { quiet: true })),
    stop: leave,
  })
  const [asking, setAsking] = useState(false)

  // Which course is open: the one last pressed, else the one last played. In the tray it can also be put away.
  const [pressed, setPressed] = useKept<string | null>('library.course', null)
  const [up, setUp] = useState(false)
  const library = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const showing = useRef<string | null>(null)
  const over = wide && showsAll ? new URLSearchParams(search).get('open') : null
  const standsOver = useRef(false)
  standsOver.current = wide && showsAll
  const show = useCallback((id: string) => {
    setPressed(id)
    // Over all the courses it is a step further in, so the browser's own Back leads out of it too.
    if (standsOver.current) onNavigate(`/library?open=${encodeURIComponent(id)}`, { quiet: true })
    else setUp(true)
  }, [setPressed, onNavigate])
  const press = useCallback((id: string) => {
    if (showing.current === id) setUp(false)
    else show(id)
  }, [show])
  useAddressedCourse(search, onNavigate, show)
  // A page that is left puts its tray away.
  useEffect(() => () => setUp(false), [])
  const everything = lessons.length > 0 ? lessons : offered
  const openLesson = everything.find(item => item.course.id === (over ?? pressed)) ?? last
  const openId = openLesson?.course.id ?? null
  const trayUp = up && !wide && !selecting.on && openId !== null
  showing.current = trayUp ? openId : null
  const overLesson = over ? everything.find(item => item.course.id === over) ?? null : null
  useEscape(overLesson !== null, leave)
  // The row that was pressed stays in sight over the tray, so the next one can be pressed from there.
  useEffect(() => {
    const row = trayUp && list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(openId)}"]`)
    if (!row) return
    const covered = row.getBoundingClientRect().bottom + 12 - (window.innerHeight - document.getElementById('library-open')!.offsetHeight)
    if (covered > 0) window.scrollBy({ top: covered, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  }, [trayUp, openId])

  const pick = (next: string | null) => {
    if (next === subject) return
    setUp(false)
    if (!list.current) return choose(next)
    const scroller = scrollerOf(list.current)
    void glide(list.current, () => {
      flushSync(() => choose(next))
      scroller.scrollTop = 0
    })
  }
  const turnAll = () => {
    const next = !showsAll
    saveShowsAll(next)
    logInfo('library', 'library.view_changed', next ? 'Shows all courses as icons.' : 'Shows the list.')
    fly(library.current!, () => {
      flushSync(() => {
        setUp(false)
        setShowsAll(next)
      })
      scrollerOf(list.current!).scrollTop = 0
    })
  }

  const isYours = (id: string) => lessons.some(lesson => lesson.course.id === id)
  const onListKey = (event: KeyboardEvent) => {
    const stops = [...(list.current?.querySelectorAll<HTMLElement>('[data-stop]:not(:disabled)') ?? [])].filter(stop => !stop.closest('[data-shuts]'))
    const from = stops.indexOf(event.target as HTMLElement)
    if (from < 0) return
    const id = stops[from]!.dataset.courseId
    if (event.key === 'Enter' && id && id === openId && beside && !selecting.on) {
      event.preventDefault()
      return play(id)
    }
    const next = stops[stepFrom(event.key, stops, from)]
    if (!next) return
    event.preventDefault()
    next.focus()
    if (next.dataset.courseId && beside && !selecting.on) show(next.dataset.courseId)
  }

  /** Out of the Library and nothing more: what you made is still in Create, and progress is kept for all of them. */
  const remove = (ids: readonly string[]) => {
    const gone = lessons.filter(lesson => ids.includes(lesson.course.id))
    if (gone.length === 0) return
    markLeftLibrary(...ids)
    setUp(false)
    if (over || selecting.on) onceWindowsAreShut(leave)
    const { who, kept } = whatGoes(gone)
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

  const latest = useRef({ opened, play })
  latest.current = { opened, play }
  const ahead = useCallback((lesson: YourLesson) => latest.current.opened(lesson), [])
  const onStart = useCallback((id: string) => latest.current.play(id), [])

  const as = showsAll ? 'icon' : 'row'
  const rows = (items: readonly YourLesson[]) => (
    <ul role="list" className={showsAll ? 'sx-library-icons' : undefined}>
      {items.map((lesson, nth) => (
        <CourseRow
          key={lesson.course.id}
          lesson={lesson}
          now={now}
          nth={nth}
          as={as}
          last={showsAll && lesson === first && lesson.course.lastOpenedAt !== null}
          open={(beside ? !selecting.on : trayUp) && lesson.course.id === openId}
          inTray={!wide}
          justAdded={lesson.course.id === justAddedId}
          selecting={selecting.on}
          picked={selecting.has(lesson.course.id)}
          onPress={press}
          onSelect={offered.includes(lesson) ? undefined : selecting.toggle}
        />
      ))}
    </ul>
  )
  const large = !showsAll && !selecting.on ? first : null
  const chosen = lessons.filter(lesson => selecting.has(lesson.course.id))
  // While courses are chosen to remove, the one last played is a row like the others, and stands where it stood.
  const alone = showsAll ? unfinished : first && !large ? [first] : []

  return (
    <div ref={library} className="sx-library" data-wide={wide || undefined} data-beside={beside || undefined} data-all={showsAll || undefined} data-selecting={selecting.on || undefined} data-testid="page-library">
      <h1 className="sx-sr-only">Library</h1>
      <div className="sx-library-side" inert={overLesson !== null}>
        <LibraryTop
          subjects={subjects}
          active={subject}
          onPick={pick}
          showsAll={showsAll}
          onShowAll={turnAll}
          onRemove={lessons.length > 0 && state === 'here' ? selecting.start : undefined}
          onAdd={() => onNavigate('/add')}
        />
        <div ref={list} className="sx-library-list" onKeyDown={onListKey} data-testid="library-list">
          {beside && openLesson && !selecting.on && state === 'here' && <Glide openId={openLesson.course.id} />}
          <Arrive state={state} label="Loading Your Library" testId="library-waiting" shape={showsAll ? ICONS_SHAPE : LIST_SHAPE} onTryAgain={refresh}>{!canReadSavedLessons() ? (
            <UnreadableLibrary onTryAgain={refresh} />
          ) : firstTime ? (
            <section aria-labelledby="library-group-offered" data-testid="library-group-offered">
              <h2 id="library-group-offered" className="sx-library-heading">Start With One of These</h2>
              {rows(offered)}
            </section>
          ) : (
            <>
              {large && <FirstCourse lesson={large} said={courseWords(large, now)} open={beside ? large.course.id === openId : trayUp && large.course.id === openId} controls={wide ? undefined : 'library-open'} onPress={press} onStart={onStart} />}
              {alone.length > 0 && rows(alone)}
              {!showsAll && <Fold id="recent" title="Recent" startsOpen items={near}>{rows}</Fold>}
              {!showsAll && <Fold id="older" title="Older" items={older}>{rows}</Fold>}
              {/* All there is, so it need not be opened first. */}
              {unfinished.length === 0 && finished.length > 0 ? (
                <section aria-labelledby="library-group-finished" data-testid="library-group-finished">
                  <h2 id="library-group-finished" className="sx-library-heading">Finished</h2>
                  {rows(finished)}
                </section>
              ) : <Fold id="finished" title="Finished" items={finished}>{rows}</Fold>}
            </>
          )}</Arrive>
        </div>
        <SelectBar selecting={selecting} total={listed.length} title="Remove Courses">
          <SelectAction icon={<Trash2 size={17} strokeWidth={2.1} aria-hidden="true" />} danger disabled={selecting.chosen.length === 0} testId="select-remove" onPress={() => setAsking(true)}>Remove</SelectAction>
        </SelectBar>
      </div>
      {beside && <div className="sx-library-beside">{state === 'here' && <Beside listed={openLesson && !listed.includes(openLesson) ? [...listed, openLesson] : listed} openId={openId} ahead={ahead} opened={opened} />}</div>}
      {overLesson && (
        <div className="sx-library-over sx-course-colors" style={courseColorVars(overLesson.course.hue)} data-testid="library-over">
          {opened(overLesson)}
          <button type="button" className="sx-library-leave" autoFocus data-testid="library-over-back" onClick={leave}>
            <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
            All Courses
          </button>
        </div>
      )}
      {!wide && openLesson && (
        <Tray open={trayUp} onClose={() => setUp(false)} name={openLesson.course.name} shows={openLesson.course.id} id="library-open" testId="library-open" className="sx-course-colors sx-library-tray" style={courseColorVars(openLesson.course.hue)}>
          {opened(openLesson)}
        </Tray>
      )}
      <ConfirmDialog
        open={asking && selecting.on && chosen.length > 0}
        title={`Remove ${chosen.length === 1 ? chosen[0]!.course.name : countOf(chosen.length)}?`}
        body={`${chosen.length === 1 ? 'It leaves' : 'They leave'} your Library. ${whatGoes(chosen).kept}`}
        confirmLabel="Remove"
        confirmTone="danger"
        testId="library-remove-question"
        onConfirm={() => { setAsking(false); remove(selecting.chosen) }}
        onCancel={() => setAsking(false)}
      />
      {card && <MedalOverlay course={card} open celebrating={false} actionLabel="Done" onClose={() => setCard(null)} />}
    </div>
  )
}

/** What courses that leave are called together, and what is kept of them. */
function whatGoes(gone: readonly YourLesson[]): { who: string; kept: string } {
  const mine = gone.filter(lesson => lesson.origin !== 'syntax').length
  return {
    who: gone.length === 1 ? gone[0]!.course.name : countOf(gone.length),
    kept: mine > 0 && mine === gone.length ? `${mine === 1 ? 'It is' : 'They are'} still in Create.` : 'Your progress is kept.',
  }
}

/** Where an arrow key leads: along a row of icons, and from any line to what stands nearest on the next one. */
function stepFrom(key: string, stops: readonly HTMLElement[], from: number): number {
  const inIcons = stops[from]!.closest('.sx-library-icons')
  if (key === 'ArrowRight' || key === 'ArrowLeft') return inIcons ? from + (key === 'ArrowRight' ? 1 : -1) : -1
  const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0
  if (!step) return -1
  const here = stops[from]!.getBoundingClientRect()
  let best = -1, line = 0, apart = Infinity
  for (let at = from + step; stops[at]; at += step) {
    const box = stops[at]!.getBoundingClientRect()
    if (inIcons && Math.abs(box.top - here.top) < 4) continue
    if (best >= 0 && Math.abs(box.top - line) > 4) break
    const off = Math.abs(box.left + box.width / 2 - here.left - here.width / 2)
    if (off < apart) [best, line, apart] = [at, box.top, off]
  }
  return best
}

const ICONS_SHAPE = <ul className="sx-library-icons sx-library-icons-shape">{Array.from({ length: 12 }, (_, i) => <li key={i}><i className="sx-shape" /><b className="sx-shape" /></li>)}</ul>

/** The Library's own banner and rows, empty, at their real size. */
const LIST_SHAPE = <ul className="sx-library-shape"><li className="sx-shape" />{Array.from({ length: 6 }, (_, i) => <li key={i}><i className="sx-shape" /><b className="sx-shape" /><b className="sx-shape" /></li>)}</ul>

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
