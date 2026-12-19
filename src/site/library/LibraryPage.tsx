import { useEffect, useMemo, useState } from 'react'
import { Compass } from 'lucide-react'
import { clearLeftLibrary, markLeftLibrary, useSiteCourses, type SiteCourse } from '../courses'
import { logInfo } from '../core/log'
import { AccoladesSheet } from '../school/AccoladesSheet'
import { Part, Slot } from '../slots/Part'
import { Key } from '../ui/key'
import { Page } from '../ui/page'
import { useStudentState } from '../student/studentStore'
import { hasPreviewedAiLesson, markAiLessonPreviewed } from './aiLessons'
import { readCommunityLessons } from './community'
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

/** Every lesson on this device. More are found on Community, in Settings, through Browse All (DECISIONS N89). */
export function LibraryPage({ searchValue, onSearchChange, onNavigate, samplesOverride, onNotice }: LibraryPageProps) {
  const { courses, extensions, refresh } = useSiteCourses({ samples: samplesOverride })
  const student = useStudentState()
  const isOffline = useOffline()
  const { filters, justAddedId, choose } = useLibraryVisit()

  const [query, setQuery] = useState(searchValue)
  useEffect(() => setQuery(searchValue), [searchValue])
  const changeQuery = (next: string) => {
    setQuery(next)
    onSearchChange(next)
  }

  const [order, setOrder] = useState<LibraryOrder>(readSavedOrder)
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
  const browseAll = () => onNavigate('/settings/community')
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

  const nothingFound = yours.shown.length === 0

  return (
    <Page
      title="Library"
      className="sx-library"
      testId="page-library"
      actions={
        <Part id="library.add-button@1" model={{ onNavigate }}>
          <Key size="small" width="words" data-testid="library-browse-all" onClick={browseAll}>
            <Compass size={17} strokeWidth={2.2} aria-hidden="true" />
            Browse All
          </Key>
        </Part>
      }
    >
      <Part
        id="library.strip@1"
        model={{ states: yours.states, subjects: yours.subjects, activeState: yours.filters.progress, activeSubject: yours.filters.subject, onSelect: progress => choose({ progress }) }}
      >
      <LibraryToolbar
        query={query}
        onQuery={changeQuery}
        filterCount={yours.filterCount}
        onOpenFilters={() => setFiltersOpen(true)}
        sort={yours.bundle ? null : { value: order, options: ORDER_OPTIONS, onPick: id => { setOrder(id as LibraryOrder); saveOrder(id as LibraryOrder) } }}
      />
      </Part>
      <p className="sx-library-heard" role="status">
        {query.trim() || yours.filterCount > 0 ? `${yours.shown.length} ${yours.shown.length === 1 ? 'Lesson' : 'Lessons'}` : ''}
      </p>

      <Slot
        id="library.before-grid@1"
        model={{ count: yours.shown.length, total: lessons.length, activeState: filters.progress, activeSubject: filters.subject, searchValue: query }}
        className="sx-library-slot"
      />

      {lessons.length === 0 ? (
        canReadSavedLessons() ? <EmptyLibrary onBrowse={browseAll} /> : <UnreadableLibrary onTryAgain={refresh} />
      ) : nothingFound ? (
        <NothingFound
          query={query}
          communityMatches={query.trim() ? communityLessons.filter(lesson => !inLibrary.has(lesson.course.id) && matchesSearch(lesson.course, query)).length : 0}
          onSeeCommunity={browseAll}
          onClear={clearAll}
        />
      ) : (
        <Part
          id="library.grid@1"
          model={{ count: yours.shown.length, total: lessons.length, activeState: yours.filters.progress, activeSubject: yours.filters.subject, searchValue: query }}
        >
          <YoursView arranged={yours} justAddedId={justAddedId} isOffline={isOffline} actions={actions} />
        </Part>
      )}

      <FilterSheet
        open={filtersOpen}
        groups={yours.groups}
        filterCount={yours.filterCount}
        shownCount={yours.shown.length}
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
