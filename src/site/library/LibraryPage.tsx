import { LibraryBig } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { clearLeftLibrary, getNextLessonForCourse, markLeftLibrary, useSiteCourses, type SiteCourse } from '../courses'
import { logInfo } from '../core/log'
import { usePageVisible } from '../frame/pageVisibility'
import { AccoladesSheet } from '../accolades/AccoladesSheet'
import { Part, Slot } from '../slots/Part'
import { PageSkeleton } from '../ui/loading'
import { Page } from '../ui/page'
import { lessonToFinishFirst } from '../course/courseReading'
import { hasPreviewedAiLesson, markAiLessonPreviewed } from './aiLessons'
import { readCommunityCourses } from '../community/community'
import { LessonSheet } from './LessonSheet'
import { canReadSavedLessons } from './libraryData'
import type { LibraryItemActions } from './LibraryItem'
import { matchesSearch, ORDER_OPTIONS, readSavedOrder, saveOrder, type LibraryOrder } from './libraryModel'
import { EmptyLibrary, NothingFound, UnreadableLibrary } from './LibraryStates'
import { LibraryToolbar } from './LibraryToolbar'
import { NO_FILTERS, useLibraryVisit } from './useLibraryVisit'
import { useOffline } from './useOffline'
import { arrangeYours, FEW_COURSES, readYourLessons } from './yours'
import { openCreate } from '../create/createSheetState'
import { BrowseAllButton } from './BrowseAllButton'
import { YoursView } from './YoursView'
import { CourseWorlds } from './player/CourseWorlds'
import { EmptyPlayer, LoadingPlayer, UnreadablePlayer } from './player/EmptyPlayer'
import { MedalOverlay } from './player/MedalOverlay'
import { useLab } from '../core/labs'
import './library.css'

export interface LibraryPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onSearchAllOfSyntax: () => void
  searchActionSignal?: { kind: 'enter' | 'down'; seq: number } | null
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

/**
 * A change that reshapes the page, such as the last course of a section going, cross-fades from the old page to the
 * new one, so covers never jump. The browser draws the fade from two pictures of the page, moving only opacity.
 */
function smoothly(change: () => void) {
  const start = (document as Document & { startViewTransition?: (update: () => void) => unknown }).startViewTransition
  if (!start || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return change()
  start.call(document, () => flushSync(change))
}

/** Every course on this device. More are found on Community, in Settings, through Browse All (DECISIONS N89). */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, onNotice }: LibraryPageProps) {
  const { courses, extensions, refresh, waiting } = useSiteCourses()
  const isOffline = useOffline()
  const player = useLab('newLibrary')
  const { filters, justAddedId, choose } = useLibraryVisit()

  const [query, setQuery] = useState(searchValue)
  // The top bar's search is typed over other pages too. The Library waits hidden there, so it takes the words up as it shows.
  const visible = usePageVisible()
  const [taken, setTaken] = useState(searchValue)
  if (visible && taken !== searchValue) {
    setTaken(searchValue)
    setQuery(searchValue)
  }
  const changeQuery = (next: string) => {
    setQuery(next)
    onSearchChange(next)
  }

  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [details, setDetails] = useState<{ course: SiteCourse; open: boolean; madeWithAi: boolean } | null>(null)
  const [card, setCard] = useState<{ courseId: string; open: boolean } | null>(null)
  const [medalCourse, setMedalCourse] = useState<SiteCourse | null>(null)

  const initialSelection = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    return { courseId: params.get('course'), lessonId: params.get('lesson') }
  }, [])

  const lessons = useMemo(() => readYourLessons(courses, extensions), [courses, extensions])
  const siteById = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(siteById.keys()), [siteById])
  const communityCourses = useMemo(readCommunityCourses, [])

  const yours = useMemo(
    // The worlds show every course and look through them themselves (AllCourses).
    () => arrangeYours({ lessons, filters: player ? NO_FILTERS : filters, query: player ? '' : query, order: player ? 'active' : order, now: Date.now(), onChoose: choose }),
    [player, lessons, filters, query, order, choose],
  )
  // The covers fade in when a filter changes them. The first ones arrive with the page instead: a fade kept for them
  // would play again as the page's arrival ends (plan/blueprints/performance.md).
  const shownKey = JSON.stringify(yours.filters)
  const [firstShownKey] = useState(shownKey)
  const [filtered, setFiltered] = useState(false)
  if (!filtered && shownKey !== firstShownKey) setFiltered(true)
  const browseAll = () => onNavigate('/settings/community')
  const clearFilters = () => choose(NO_FILTERS)
  const clearAll = () => {
    clearFilters()
    changeQuery('')
  }

  const openLesson = (course: SiteCourse, stepId?: string) => {
    logInfo('course', 'course.opened', `Opened "${course.name}" from the Library.`, { courseId: course.id, courseName: course.name, source: 'library' })
    const path = `/course/${encodeURIComponent(course.id)}`
    if (player) {
      const targetId = stepId ?? getNextLessonForCourse(course).lessonId ?? course.lessons[0]?.id
      if (targetId) {
        const first = lessonToFinishFirst(course, targetId)
        if (first) {
          onNotice?.(`Finish Lesson ${first.number} and this one opens`)
          return
        }
        onNavigate(`${path}/lesson/${encodeURIComponent(targetId)}`)
        return
      }
    }
    onNavigate(stepId ? `${path}/lesson/${encodeURIComponent(stepId)}` : path)
  }

  const remove = (course: SiteCourse) => {
    setDetails(current => current && { ...current, open: false })
    smoothly(() => markLeftLibrary(course.id))
    logInfo('library', 'library.lesson_removed', `Removed "${course.name}" from the Library.`, { courseId: course.id })
    onNotice?.(`${course.name} removed. Your progress is kept.`, () => smoothly(() => clearLeftLibrary(course.id)), 'Undo')
  }

  const latestActions: LibraryItemActions = {
    onOpen: ({ site, course, madeWithAi }) => {
      // A lesson made with AI is looked over once before it is started.
      if (madeWithAi && !course.hasOpenedLesson && !hasPreviewedAiLesson(site.id)) setDetails({ course: site, open: true, madeWithAi: true })
      else openLesson(site)
    },
    onDetails: ({ site, madeWithAi }) => setDetails({ course: site, open: true, madeWithAi }),
    onSeeCard: ({ site }) => setCard({ courseId: site.id, open: true }),
    onChange: () => openCreate('library'),
    onRemove: ({ site }) => remove(site),
  }
  // The same five functions for as long as the page lives, so a letter typed or a move elsewhere redraws no card.
  const actionsNow = useRef(latestActions)
  actionsNow.current = latestActions
  const [actions] = useState<LibraryItemActions>(() => ({
    onOpen: lesson => actionsNow.current.onOpen(lesson),
    onDetails: lesson => actionsNow.current.onDetails(lesson),
    onSeeCard: lesson => actionsNow.current.onSeeCard(lesson),
    onChange: lesson => actionsNow.current.onChange(lesson),
    onRemove: lesson => actionsNow.current.onRemove(lesson),
  }))

  const nothingFound = yours.shown.length === 0

  // A few courses are taken in at a glance, so the page is their title and their covers, with Browse All at the
  // title's end. The tools come with more, or while a search or a filter from earlier is still at work.
  const inUse = query.trim() !== '' || yours.filterCount > 0
  const showTools = lessons.length > FEW_COURSES || (lessons.length > 0 && inUse)
  // The account has not said what is in its Library yet: show its shape, never a course it may not have.
  if (waiting) return player ? <LoadingPlayer /> : <PageSkeleton shape="library" label="Loading your Library" />

  const sheets = (
    <>
      {details && (
        <LessonSheet
          course={details.course}
          open={details.open}
          madeWithAi={details.madeWithAi}
          onClose={() => setDetails({ ...details, open: false })}
          onStart={(course, stepId) => {
            if (details.madeWithAi) markAiLessonPreviewed(course.id)
            setDetails({ ...details, open: false })
            openLesson(course, stepId)
          }}
          onChange={() => openCreate('library')}
          onRemove={remove}
        />
      )}
      {card && (
        <AccoladesSheet
          open={card.open}
          onClose={() => setCard({ ...card, open: false })}
          onNavigate={onNavigate}
          initialCourseId={card.courseId}
        />
      )}
    </>
  )

  const groups = yours.groups.length > 0 ? yours.groups : [{ state: 'shown', title: yours.bundle?.name ?? (query.trim() ? 'Found' : 'Your Courses'), lessons: yours.shown }]
  const nothingFoundHere = (
    <NothingFound
      query={query}
      communityMatches={query.trim() ? communityCourses.filter(lesson => !inLibrary.has(lesson.course.id) && matchesSearch(lesson.course, query)).length : 0}
      onSeeCommunity={browseAll}
      onClear={clearAll}
    />
  )

  if (player && lessons.length === 0)
    return canReadSavedLessons() ? (
      <EmptyPlayer covers={communityCourses.map(item => item.course)} onBrowse={browseAll} onMake={() => openCreate('library')} />
    ) : (
      <UnreadablePlayer onTryAgain={refresh} />
    )

  // Labs: the Library as worlds to stand on, until its next design is chosen (DECISIONS N181).
  if (player)
    return (
      <div className="sx-library-stage" data-testid="page-library">
        <h1 className="sx-sr-only">Library</h1>
        <Part
          id="library.grid@1"
          className="sx-library-stage-part"
          model={{ count: yours.shown.length, total: lessons.length, activeState: yours.filters.progress, activeSubject: yours.filters.subject, searchValue: query }}
        >
          <CourseWorlds
            groups={yours.groups}
            lastPlayedId={yours.lastPlayedId}
            initialCourseId={initialSelection.courseId}
            initialLessonId={initialSelection.lessonId}
            query={query}
            onQuery={changeQuery}
            onOpen={(lesson, lessonId) => (lessonId ? openLesson(lesson.site, lessonId) : actions.onOpen(lesson))}
            onDetails={actions.onDetails}
            onSeeCard={lesson => setMedalCourse(lesson.site)}
            onFindMore={browseAll}
          />
        </Part>
        {medalCourse && (
          <MedalOverlay
            course={medalCourse}
            open
            celebrating={false}
            actionLabel="Done"
            onClose={() => setMedalCourse(null)}
          />
        )}
        {sheets}
      </div>
    )

  return (
    <Page
      title="Library"
      icon={LibraryBig}
      hue="violet"
      scene="library"
      className="sx-library"
      testId="page-library"
      actions={lessons.length > 0 && (
        <>
          {showTools && (
            <Part
              id="library.strip@1"
              model={{ states: yours.states, subjects: yours.subjects, activeState: yours.filters.progress, activeSubject: yours.filters.subject, onSelect: progress => choose({ progress }) }}
            >
              <LibraryToolbar
                query={query}
                onQuery={changeQuery}
                narrowings={yours.narrowings}
                onClearNarrowings={() => choose(NO_FILTERS)}
                sort={yours.bundle ? null : { value: order, options: ORDER_OPTIONS, onPick: id => { setOrder(id as LibraryOrder); saveOrder(id as LibraryOrder) } }}
                officialOnly={yours.filters.origin === 'syntax'}
                onOfficialOnly={() => choose({ origin: yours.filters.origin === 'syntax' ? null : 'syntax' })}
                inUse={inUse}
              />
            </Part>
          )}
          <Part id="library.add-button@1" model={{ onNavigate }}>
            <BrowseAllButton onPress={browseAll} />
          </Part>
        </>
      )}
    >
      <p className="sx-sr-only" role="status">
        {query.trim() || yours.filterCount > 0 ? `${yours.shown.length} ${yours.shown.length === 1 ? 'Course' : 'Courses'}` : ''}
      </p>

      <Slot
        id="library.before-grid@1"
        model={{ count: yours.shown.length, total: lessons.length, activeState: filters.progress, activeSubject: filters.subject, searchValue: query }}
        className="sx-library-slot"
      />

      {lessons.length === 0 ? (
        canReadSavedLessons() ? <EmptyLibrary onBrowse={browseAll} /> : <UnreadableLibrary onTryAgain={refresh} />
      ) : nothingFound ? (
        nothingFoundHere
      ) : (
        <Part
          id="library.grid@1"
          model={{ count: yours.shown.length, total: lessons.length, activeState: yours.filters.progress, activeSubject: yours.filters.subject, searchValue: query }}
        >
          <div key={shownKey} className="sx-library-shown" data-filtered={filtered || undefined}>
            <YoursView arranged={yours} justAddedId={justAddedId} isOffline={isOffline} actions={actions} />
          </div>
        </Part>
      )}

      {sheets}
    </Page>
  )
}
