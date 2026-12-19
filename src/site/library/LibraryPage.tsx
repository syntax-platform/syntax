import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { clearLeftLibrary, markLeftLibrary, useSiteCourses, type SiteCourse } from '../courses'
import { logInfo } from '../core/log'
import { AccoladesSheet } from '../school/AccoladesSheet'
import { Part, Slot } from '../slots/Part'
import { Key } from '../ui/key'
import { Page } from '../ui/page'
import { useStudentState } from '../v3/studentStore'
import { hasPreviewedAiLesson, markAiLessonPreviewed } from './aiLessons'
import { arrangeCommunity, COMMUNITY_ORDERS, readCommunityLessons, readCommunityOrder, saveCommunityOrder, type CommunityOrder } from './community'
import { CommunityView } from './CommunityView'
import { FilterSheet } from './FilterGroups'
import { LessonSheet } from './LessonSheet'
import { canReadSavedLessons } from './libraryData'
import type { LibraryItemActions } from './LibraryItem'
import { matchesSearch, ORDER_OPTIONS, readSavedOrder, saveOrder, type LibraryOrder } from './libraryModel'
import { EmptyLibrary, NothingFound, UnreadableLibrary } from './LibraryStates'
import { LibraryToolbar } from './LibraryToolbar'
import { NO_FILTERS, useLibraryVisit } from './useLibraryVisit'
import { useOffline } from './useOffline'
import { arrangeYours, readYourLessons } from './yours'
import { YoursView } from './YoursView'
import './library.css'

export interface LibraryPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onSearchAllOfSyntax: () => void
  searchActionSignal?: { kind: 'enter' | 'down'; seq: number } | null
  samplesOverride?: boolean
  onNotice?: (message: string, onUndo?: () => void, actionLabel?: string) => void
}

/** Every lesson on this device, and every lesson that can be added to it. */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, samplesOverride, onNotice }: LibraryPageProps) {
  const { courses, extensions, refresh } = useSiteCourses({ samples: samplesOverride })
  const student = useStudentState()
  const isOffline = useOffline()
  const { view, filters, justAddedId, setView, choose } = useLibraryVisit()

  const [query, setQuery] = useState(searchValue)
  useEffect(() => setQuery(searchValue), [searchValue])
  const changeQuery = (next: string) => {
    setQuery(next)
    onSearchChange(next)
  }

  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
  const [communityOrder, setCommunityOrder] = useState<CommunityOrder>(readCommunityOrder)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [details, setDetails] = useState<{ course: SiteCourse; open: boolean; madeWithAi: boolean } | null>(null)
  const [card, setCard] = useState<{ courseId: string; open: boolean } | null>(null)

  const lessons = useMemo(() => readYourLessons(courses, extensions, student), [courses, extensions, student])
  const siteById = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(siteById.keys()), [siteById])
  const communityLessons = useMemo(readCommunityLessons, [])

  const yours = useMemo(
    () => arrangeYours({ lessons, filters, query, order, now: Date.now(), onChoose: choose }),
    [lessons, filters, query, order, choose],
  )
  const community = useMemo(
    () =>
      arrangeCommunity({
        lessons: communityLessons,
        inLibrary,
        choice: { subject: filters.subject, maker: filters.maker },
        query,
        order: communityOrder,
        onChoose: choose,
      }),
    [communityLessons, inLibrary, filters.subject, filters.maker, query, communityOrder, choose],
  )

  const inYours = view === 'yours'
  const now = inYours ? yours : community
  const clearFilters = () => choose(NO_FILTERS)
  const clearAll = () => {
    clearFilters()
    changeQuery('')
  }

  const openLesson = (course: SiteCourse, stepId?: string) => {
    logInfo('course', 'course.opened', `Opened "${course.name}" from the Library.`, { courseId: course.id, courseName: course.name, source: 'library' })
    const path = `/course/${encodeURIComponent(course.id)}`
    onNavigate(stepId ? `${path}/lesson/${encodeURIComponent(stepId)}` : path)
  }

  const remove = (course: SiteCourse) => {
    setDetails(current => current && { ...current, open: false })
    markLeftLibrary(course.id)
    logInfo('library', 'library.lesson_removed', `Removed "${course.name}" from the Library.`, { courseId: course.id })
    onNotice?.(`${course.name} removed. Your progress is kept.`, () => clearLeftLibrary(course.id), 'Undo')
  }

  const actions: LibraryItemActions = {
    onOpen: ({ site, course, madeWithAi }) => {
      const isDraft = madeWithAi || yours.bundle?.standing === 'ai'
      // A lesson made with AI is looked over once before it is started.
      if (isDraft && !course.hasOpenedLesson && !hasPreviewedAiLesson(site.id)) setDetails({ course: site, open: true, madeWithAi: true })
      else openLesson(site)
    },
    onDetails: ({ site, madeWithAi }) =>
      setDetails({ course: site, open: true, madeWithAi: madeWithAi || yours.bundle?.standing === 'ai' }),
    onSeeCard: ({ site }) => setCard({ courseId: site.id, open: true }),
    onChange: () => onNavigate('/create'),
    onRemove: ({ site }) => remove(site),
  }

  const nothingFound = now.shown.length === 0 && (inYours || community.bundles.length === 0)

  return (
    <Page
      title="Library"
      className="sx-library"
      testId="page-library"
      actions={
        <Part id="library.add-button@1" model={{ onNavigate }}>
          <Key size="small" width="words" data-testid="library-add-course" onClick={() => onNavigate('/add')}>
            <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            Add a Lesson
          </Key>
        </Part>
      }
    >
      <Part
        id="library.strip@1"
        model={{ states: yours.states, subjects: yours.subjects, activeState: yours.filters.progress, activeSubject: yours.filters.subject, onSelect: progress => choose({ progress }) }}
      >
      <LibraryToolbar
        view={view}
        onView={setView}
        query={query}
        onQuery={changeQuery}
        filterCount={now.filterCount}
        onOpenFilters={() => setFiltersOpen(true)}
        sort={
          inYours
            ? yours.bundle
              ? null
              : { value: order, options: ORDER_OPTIONS, onPick: id => { setOrder(id as LibraryOrder); saveOrder(id as LibraryOrder) } }
            : { value: communityOrder, options: COMMUNITY_ORDERS, onPick: id => { setCommunityOrder(id as CommunityOrder); saveCommunityOrder(id as CommunityOrder) } }
        }
      />
      </Part>
      <p className="sx-library-heard" role="status">
        {query.trim() || now.filterCount > 0 ? `${now.shown.length} ${now.shown.length === 1 ? 'Lesson' : 'Lessons'}` : ''}
      </p>

      <Slot
        id="library.before-grid@1"
        model={{ count: now.shown.length, total: lessons.length, activeState: filters.progress, activeSubject: filters.subject, searchValue: query }}
        className="sx-library-slot"
      />

      {inYours && lessons.length === 0 ? (
        canReadSavedLessons() ? <EmptyLibrary onBrowse={() => setView('community')} /> : <UnreadableLibrary onTryAgain={refresh} />
      ) : nothingFound ? (
        <NothingFound
          query={query}
          communityMatches={inYours && query.trim() ? communityLessons.filter(lesson => !inLibrary.has(lesson.course.id) && matchesSearch(lesson.course, query)).length : 0}
          onSeeCommunity={() => { clearFilters(); setView('community') }}
          onClear={clearAll}
        />
      ) : inYours ? (
        <Part
          id="library.grid@1"
          model={{ count: yours.shown.length, total: lessons.length, activeState: yours.filters.progress, activeSubject: yours.filters.subject, searchValue: query }}
        >
          <YoursView arranged={yours} justAddedId={justAddedId} isOffline={isOffline} actions={actions} />
        </Part>
      ) : (
        <CommunityView
          arranged={community}
          lessons={communityLessons}
          siteById={siteById}
          isOffline={isOffline}
          onStart={openLesson}
          onSeeBundle={bundle => { setView('yours'); changeQuery(''); choose({ ...NO_FILTERS, bundle: bundle.id }) }}
          onNotice={onNotice}
        />
      )}

      <FilterSheet
        open={filtersOpen}
        groups={now.groups}
        filterCount={now.filterCount}
        shownCount={now.shown.length}
        onClear={clearFilters}
        onClose={() => setFiltersOpen(false)}
      />
      {details && (
        <LessonSheet
          course={details.course}
          open={details.open}
          inLibrary
          madeWithAi={details.madeWithAi}
          onClose={() => setDetails({ ...details, open: false })}
          onStart={(course, stepId) => {
            if (details.madeWithAi) markAiLessonPreviewed(course.id)
            setDetails({ ...details, open: false })
            openLesson(course, stepId)
          }}
          onChange={() => onNavigate('/create')}
          onRemove={remove}
        />
      )}
      {card && (
        <AccoladesSheet
          open={card.open}
          onClose={() => setCard({ ...card, open: false })}
          onNavigate={onNavigate}
          initialCourseId={card.courseId}
          samplesOverride={samplesOverride}
        />
      )}
    </Page>
  )
}
