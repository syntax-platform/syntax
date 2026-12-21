// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/SongSelect.cs (the screen: the grid of wedges and carousel with its widths,
//   the gradients behind them, the background dim and blur, the wedges' entry, keyboard handling, starting)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (OnPressed: keyboard traversal and activation)
//   vendor/osu/osu/osu.Game/OsuGame.cs (SHEAR, SCREEN_EDGE_MARGIN)
// Changed for Syntax: the carousel is on the left and the wedges on the right (plan/DECISIONS.md N175). The search
// box and Browse All take the filter control's place. The footer holds one button, to start the chosen course.
// osu! scales its whole interface to fit 1024 by 768; --u is that scale in pixels, set from the screen's size.

import { Award, Compass, Info, Play, Search, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { BackgroundScreenBeatmap } from './BackgroundScreenBeatmap'
import { choosable, courseStatus, HEIGHTS, layOut, type CarouselGroup } from './BeatmapCarousel'
import { BeatmapDetailsArea } from './BeatmapDetailsArea'
import { BeatmapMetadataWedge } from './BeatmapMetadataWedge'
import { BeatmapTitleWedge } from './BeatmapTitleWedge'
import { Carousel, type CarouselHandle, type Selectable } from './Carousel'
import { easingVars } from './Easing'
import { colourProviderVars } from './OsuColour'
import './song-select.css'

/** OsuGame.SHEAR, as an angle. */
export const SHEAR_DEGREES = (Math.atan(0.2) * 180) / Math.PI

/** Below this width the screen is a phone's: the carousel alone, with a bar to start. */
const PHONE_WIDTH = 700

/** The course chosen last, kept while Syntax is open, so coming back to the Library finds it again. */
let rememberedKey: string | null = null

export interface SongSelectProps {
  groups: readonly CarouselGroup[]
  lastPlayedId: string | null
  initialCourseId?: string | null
  initialLessonId?: string | null
  query: string
  launching?: boolean
  onQuery: (next: string) => void
  onOpen: (lesson: YourLesson, lessonId?: string) => void
  onDetails: (lesson: YourLesson) => void
  onSeeCard?: (lesson: YourLesson) => void
  onBrowseAll: () => void
  /** Shown in the carousel's place when nothing matches (SongSelect's NoResultsPlaceholder). */
  noResults?: ReactNode
}

function recommendedKeyForCourse(lesson: YourLesson): string {
  const next = getNextLessonForCourse(lesson.site)
  const targetLessonId =
    getCourseState(lesson.course) !== 'finished'
      ? next?.lessonId ?? lesson.site.lessons[0]?.id
      : lesson.site.lessons[0]?.id
  return targetLessonId ? `lesson:${lesson.course.id}:${targetLessonId}` : `course:${lesson.course.id}`
}

function firstChoice(groups: readonly CarouselGroup[], lastPlayedId: string | null): string | null {
  const all = groups.flatMap(group => group.lessons)
  // Just Made comes first and is chosen first; otherwise what was played last.
  const pick = groups[0]?.state === 'just-made' ? all[0] : all.find(lesson => lesson.course.id === lastPlayedId) ?? all[0]
  return pick ? recommendedKeyForCourse(pick) : null
}

function courseIdOf(key: string | null): string | null {
  return key?.split(':')[1] ?? null
}

/**
 * Fluid proportional grid across every viewport (phone, narrow desktop, standard, 1080p, 1440p+):
 * gives the left osu! carousel a commanding 53-55% width with a tight center gap while scaling cleanly up and down.
 */
function measure(width: number, height: number) {
  const phone = width < PHONE_WIDTH
  if (phone) {
    // Keep lesson rows >= 44px tall on phone (HEIGHTS.lesson = 45 * unit).
    const unit = Math.min(1.12, Math.max(0.98, width / 400))
    return { phone, unit, list: width, wedges: 0 }
  }
  const unit = Math.max(0.78, Math.min(1.7, Math.min(width / 1120, height / 720)))
  const gap = Math.min(Math.round(16 * unit), Math.round(width * 0.015))
  const list = Math.round(Math.min(width * 0.54, Math.max(420, 780 * unit)))
  const wedges = Math.round(Math.min(width - list - gap, Math.max(340, 700 * unit)))
  return { phone, unit, list, wedges }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

export function SongSelect({
  groups,
  lastPlayedId,
  initialCourseId,
  initialLessonId,
  query,
  launching = false,
  onQuery,
  onOpen,
  onDetails,
  onSeeCard,
  onBrowseAll,
  noResults,
}: SongSelectProps) {
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const carouselRef = useRef<CarouselHandle>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry!.contentRect.width)
      const height = Math.round(entry!.contentRect.height)
      setSize(current => (current.width === width && current.height === height ? current : { width, height }))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])
  const grid = measure(size.width || 1280, size.height || 768)

  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() =>
    groups.some(group => group.state !== 'finished') ? new Set(['finished']) : new Set(),
  )
  const allLessons = useMemo(() => groups.flatMap(group => group.lessons), [groups])
  const allIds = useMemo(() => new Set(allLessons.map(lesson => lesson.course.id)), [allLessons])
  const lessonByCourseId = useMemo(() => new Map(allLessons.map(lesson => [lesson.course.id, lesson])), [allLessons])
  const requestedKey =
    initialCourseId && allIds.has(initialCourseId)
      ? initialLessonId
        ? `lesson:${initialCourseId}:${initialLessonId}`
        : `course:${initialCourseId}`
      : null
  const [chosenKey, setChosenKey] = useState<string | null>(() =>
    requestedKey ?? (rememberedKey && allIds.has(courseIdOf(rememberedKey) ?? '') ? rememberedKey : firstChoice(groups, lastPlayedId)),
  )
  useEffect(() => {
    if (requestedKey) setChosenKey(requestedKey)
  }, [requestedKey])
  // Track explicit user selection so clicking an auto-selected Just Made course confirms selection instead of immediately opening it.
  const userPickedKeyRef = useRef<string | null>(null)
  // A course that left the list (removed, or filtered out) gives way to the first one there is.
  const key = chosenKey && allIds.has(courseIdOf(chosenKey) ?? '') ? chosenKey : firstChoice(groups, lastPlayedId)
  const selectedCourseId = courseIdOf(key)
  // Track which course is expanded independently of selection so clicking an open course compacts it cleanly.
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(() => selectedCourseId)
  const prevSelectedCourseRef = useRef<string | null>(selectedCourseId)
  useEffect(() => {
    if (selectedCourseId !== prevSelectedCourseRef.current) {
      prevSelectedCourseRef.current = selectedCourseId
      setExpandedCourseId(selectedCourseId)
    } else if (key?.startsWith('lesson:') && selectedCourseId && expandedCourseId !== selectedCourseId) {
      setExpandedCourseId(selectedCourseId)
    }
  }, [key, selectedCourseId, expandedCourseId])
  const expandedId = expandedCourseId && allIds.has(expandedCourseId) ? expandedCourseId : null
  useEffect(() => {
    rememberedKey = key
  }, [key])

  const { items, height: layoutHeight } = useMemo(
    () => layOut(groups, expandedId, collapsedGroups, selectedCourseId),
    [groups, expandedId, collapsedGroups, selectedCourseId],
  )
  const choices = useMemo(() => choosable(items), [items])
  const chosenVisible = choices.find(item => item.key === key) ?? null
  // Keep right-side wedges & Start button valid even while the selected course's group folder is collapsed.
  const chosenCourse = chosenVisible?.lesson ?? (selectedCourseId ? lessonByCourseId.get(selectedCourseId) ?? null : null)
  const chosenLessonId = key?.startsWith('lesson:') ? key.split(':')[2] ?? null : null
  const chosenLessonIndex =
    chosenVisible?.kind === 'lesson'
      ? chosenVisible.lessonIndex
      : chosenCourse && chosenLessonId
        ? chosenCourse.site.lessons.findIndex(step => step.id === chosenLessonId)
        : -1
  const chosen: Selectable | null =
    chosenVisible ??
    (chosenCourse
      ? chosenLessonIndex >= 0 && chosenLessonId
        ? {
            kind: 'lesson',
            key: `lesson:${chosenCourse.course.id}:${chosenLessonId}`,
            lesson: chosenCourse,
            lessonId: chosenLessonId,
            lessonIndex: chosenLessonIndex,
            y: 0,
            height: HEIGHTS.lesson,
          }
        : {
            kind: 'course',
            key: `course:${chosenCourse.course.id}`,
            lesson: chosenCourse,
            group: '',
            expanded: true,
            y: 0,
            height: HEIGHTS.course,
          }
      : null)

  const flash = useCallback((itemKey: string) => {
    carouselRef.current?.flash(itemKey)
  }, [])

  const toggleGroup = useCallback(
    (groupState: string) => {
      flash(`group:${groupState}`)
      setCollapsedGroups(prev => {
        const next = new Set(prev)
        if (next.has(groupState)) next.delete(groupState)
        else next.add(groupState)
        return next
      })
    },
    [flash],
  )

  const start = useCallback(
    (item: Selectable) => {
      if (item.kind === 'lesson') {
        if (lessonToFinishFirst(item.lesson.site, item.lessonId)) return
        onOpen(item.lesson, item.lessonId)
        return
      }
      onOpen(item.lesson)
    },
    [onOpen],
  )

  // Clicking an already-expanded course compacts/collapses it cleanly; clicking a closed course expands it
  // and selects its recommended lesson. Clicking a lesson selects it on first click, and starts it on a
  // second click when unlocked and already selected.
  const activate = useCallback(
    (item: Selectable) => {
      flash(item.key)
      if (item.kind === 'course') {
        const id = item.lesson.course.id
        if (expandedId === id) {
          setExpandedCourseId(null)
          userPickedKeyRef.current = item.key
          setChosenKey(item.key)
          return
        }
        setExpandedCourseId(id)
        const nextKey = recommendedKeyForCourse(item.lesson)
        userPickedKeyRef.current = nextKey
        setChosenKey(nextKey)
        return
      }
      if (item.key === key && userPickedKeyRef.current === item.key) {
        start(item)
      } else {
        setExpandedCourseId(item.lesson.course.id)
        userPickedKeyRef.current = item.key
        setChosenKey(item.key)
      }
    },
    [expandedId, flash, key, start],
  )

  const latest = useRef({ choices, key, chosen, expandedId, query, start, unit: grid.unit, height: size.height })
  latest.current = { choices, key, chosen, expandedId, query, start, unit: grid.unit, height: size.height }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const stage = stageRef.current
      if (!stage || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (typeof stage.checkVisibility === 'function' && !stage.checkVisibility()) return
      const target = event.target
      const inSearch = target === searchRef.current
      // Keys belong to song select only when nothing else, such as a sheet, holds the focus.
      if (!(target === document.body || (target instanceof Node && stage.contains(target)))) return
      const { choices, key, chosen, expandedId, query, start, unit, height } = latest.current
      const index = choices.findIndex(item => item.key === key)
      const sets = choices.filter(item => item.kind === 'course')
      const setIndex = sets.findIndex(item => item.lesson.course.id === expandedId)
      const select = (next: Selectable | undefined) => {
        event.preventDefault()
        if (next) {
          userPickedKeyRef.current = next.key
          setChosenKey(next.key)
        }
      }
      const page = Math.max(1, Math.floor(height / (HEIGHTS.course * unit) / 2))
      switch (event.key) {
        case 'ArrowDown':
          return select(choices[Math.min(choices.length - 1, index + 1)])
        case 'ArrowUp':
          return select(choices[Math.max(0, index - 1)])
        case 'ArrowRight':
          if (inSearch) return
          return select(sets[Math.min(sets.length - 1, setIndex + 1)])
        case 'ArrowLeft':
          if (inSearch) return
          return select(sets[Math.max(0, setIndex - 1)])
        case 'PageDown':
          return select(choices[Math.min(choices.length - 1, index + page)])
        case 'PageUp':
          return select(choices[Math.max(0, index - page)])
        case 'Home':
          if (inSearch) return
          return select(choices[0])
        case 'End':
          if (inSearch) return
          return select(choices.at(-1))
        case 'Enter':
          if (!chosen) return
          event.preventDefault()
          flash(chosen.key)
          return start(chosen)
        case 'Escape':
          // Back out one step: from a lesson to its course, then out of the search.
          if (chosen?.kind === 'lesson') return select(sets.find(item => item.lesson.course.id === chosen.lesson.course.id))
          if (query) {
            event.preventDefault()
            onQuery('')
            return
          }
          if (inSearch) searchRef.current?.blur()
          return
      }
      if (!inSearch && !isTyping(target) && event.key.length === 1 && event.key !== ' ') searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onQuery])

  // ShearAligningWrapper: the details area is moved along the shear by the title wedge's height.
  const wedgesRef = useRef<HTMLDivElement>(null)
  const hasWedges = !grid.phone && Boolean(chosenCourse)
  useLayoutEffect(() => {
    const wedges = wedgesRef.current
    const title = wedges?.querySelector('.osu-title-wedge')
    if (!wedges || !title || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => wedges.style.setProperty('--title-h', `${entry!.borderBoxSize[0]?.blockSize ?? 0}px`))
    observer.observe(title)
    return () => observer.disconnect()
  }, [hasWedges])

  const status = chosenCourse ? courseStatus(chosenCourse, lastPlayedId) : null
  const next = chosenCourse ? getNextLessonForCourse(chosenCourse.site) : null
  const difficulty =
    chosen?.kind === 'lesson'
      ? { index: chosen.lessonIndex, chosen: true }
      : { index: next && chosenCourse && getCourseState(chosenCourse.course) !== 'finished' ? next.lessonNumber - 1 : 0, chosen: false }
  const chosenLockedBy =
    chosen?.kind === 'lesson' && chosenCourse ? lessonToFinishFirst(chosenCourse.site, chosen.lessonId) : null
  const startLabel = !chosenCourse
    ? 'Start'
    : chosenLockedBy
      ? `Finish Lesson ${chosenLockedBy.number}`
      : chosen?.kind === 'lesson'
        ? 'Start Lesson'
        : { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' }[getCourseState(chosenCourse.course)]

  const style = {
    ...colourProviderVars(),
    ...easingVars(),
    '--u': `${grid.unit}px`,
    '--list-w': `${grid.list}px`,
    '--wedges-w': `${grid.wedges}px`,
    '--shear': `${SHEAR_DEGREES}deg`,
  } as CSSProperties

  return (
    <div
      ref={stageRef}
      className="osu-song-select"
      data-phone={grid.phone || undefined}
      data-ready={size.width > 0 || undefined}
      data-launching={launching || undefined}
      style={style}
      data-testid="library-song-select"
    >
      <BackgroundScreenBeatmap lesson={chosenCourse} />
      {/* The gradients: black 0.3 fading out over the wedges' side, and up to 0.5 behind the carousel at its edge. */}
      <div className="osu-song-select-gradient-wedges" aria-hidden="true" />
      <div className="osu-song-select-gradient-carousel" aria-hidden="true" />

      <div className="osu-song-select-carousel-column">
        {items.length > 0 ? (
          <Carousel
            ref={carouselRef}
            items={items}
            layoutHeight={layoutHeight}
            selectedKey={key}
            lastPlayedId={lastPlayedId}
            unit={grid.unit}
            phone={grid.phone}
            reduced={reduced}
            visuallyFocusSelected={launching}
            onActivate={activate}
            onToggleGroup={toggleGroup}
          />
        ) : (
          <div className="osu-no-results">{noResults}</div>
        )}
        <div className="osu-filter-control">
          <label className="osu-search">
            <Search aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={event => onQuery(event.target.value)}
              placeholder="Search Your Courses"
              aria-label="Search Your Courses"
              data-testid="library-search"
            />
            {query && (
              <button type="button" className="osu-search-clear" onClick={() => onQuery('')} aria-label="Clear Search">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
          <button type="button" className="osu-sheared-button" onClick={onBrowseAll} data-testid="library-browse-all">
            <span className="osu-unshear">
              <Compass aria-hidden="true" />
              Browse All
            </span>
          </button>
        </div>
      </div>

      {!grid.phone && chosenCourse && status && (
        <div className="osu-song-select-wedges">
          <div ref={wedgesRef} className="osu-song-select-wedges-sheared">
            <BeatmapTitleWedge lesson={chosenCourse} status={status} difficulty={difficulty} />
            <div className="osu-song-select-wedges-spacer" />
            <BeatmapDetailsArea
              onDetails={() => onDetails(chosenCourse)}
              onSeeCard={getCourseState(chosenCourse.course) === 'finished' && onSeeCard ? () => onSeeCard(chosenCourse) : undefined}
            >
              <BeatmapMetadataWedge
                lesson={chosenCourse}
                onSeeCard={getCourseState(chosenCourse.course) === 'finished' && onSeeCard ? () => onSeeCard(chosenCourse) : undefined}
              />
            </BeatmapDetailsArea>
          </div>
        </div>
      )}

      {chosen && chosenCourse && (
        <div className="osu-footer">
          {grid.phone && (
            <>
              <span className="osu-footer-course">
                <span className="osu-footer-course-name">{chosen.kind === 'lesson' ? chosenCourse.site.lessons[chosen.lessonIndex]?.name : chosenCourse.course.name}</span>
              </span>
              {getCourseState(chosenCourse.course) === 'finished' && onSeeCard && (
                <button
                  type="button"
                  className="osu-footer-icon-btn"
                  onClick={() => onSeeCard(chosenCourse)}
                  aria-label="View Card"
                  data-testid="carousel-view-card-phone"
                >
                  <Award size={18} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="osu-footer-icon-btn"
                onClick={() => onDetails(chosenCourse)}
                aria-label="Course Details"
                data-testid="carousel-details-phone"
              >
                <Info size={18} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            className="osu-start-button"
            disabled={Boolean(chosenLockedBy)}
            onClick={() => {
              if (chosenLockedBy) return
              flash(chosen.key)
              start(chosen)
            }}
            data-testid="carousel-open"
          >
            <span className="osu-unshear">
              {!chosenLockedBy && <Play aria-hidden="true" fill="currentColor" strokeWidth={0} />}
              {startLabel}
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
