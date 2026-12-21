// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/SongSelect.cs (screen layout, keyboard traversal, starting)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (OnPressed: keyboard traversal and activation)
// Adapted for Syntax: curved carousel on the left (plan/DECISIONS.md N175), calm Syntax details panel on the right,
// light and dark theme native. Selecting a Just Made course never opens or removes it: a course starts only when the
// learner clicks Start/Continue, presses Enter, or clicks an already-explicitly-picked item a second time.

import { Compass, Play, Search, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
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
import './song-select.css'

/** Below this width the screen is a phone's: the carousel alone, with a bar to start. */
const PHONE_WIDTH = 640

/** The course chosen last, kept while Syntax is open, so coming back to the Library finds it again. */
let rememberedKey: string | null = null

export interface SongSelectProps {
  groups: readonly CarouselGroup[]
  lastPlayedId: string | null
  initialCourseId?: string | null
  initialLessonId?: string | null
  query: string
  onQuery: (next: string) => void
  onOpen: (lesson: YourLesson, lessonId?: string) => void
  onDetails: (lesson: YourLesson) => void
  onSeeCard?: (lesson: YourLesson) => void
  onBrowseAll: () => void
  /** Shown in the carousel's place when nothing matches (SongSelect's NoResultsPlaceholder). */
  noResults?: ReactNode
}

function firstChoice(groups: readonly CarouselGroup[], lastPlayedId: string | null): string | null {
  const all = groups.flatMap(group => group.lessons)
  // Just Made comes first and is chosen first; otherwise what was played last.
  const pick = groups[0]?.state === 'just-made' ? all[0] : all.find(lesson => lesson.course.id === lastPlayedId) ?? all[0]
  return pick ? `course:${pick.course.id}` : null
}

function courseIdOf(key: string | null): string | null {
  return key?.split(':')[1] ?? null
}

/** Responsive two-column split: curved carousel on the left, Syntax details panel on the right. */
function measure(width: number, height: number) {
  const phone = width < PHONE_WIDTH
  if (phone) {
    const unit = Math.min(1, Math.max(0.84, width / 420))
    return { phone, unit, list: width, wedges: 0 }
  }
  const unit = Math.min(1.08, Math.max(0.82, Math.min(width / 1180, height / 760)))
  const list = Math.round(Math.min(Math.max(width * 0.48, 420), 640))
  const wedges = Math.max(320, width - list)
  return { phone, unit, list, wedges }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

export function SongSelect({ groups, lastPlayedId, initialCourseId, initialLessonId, query, onQuery, onOpen, onDetails, onSeeCard, onBrowseAll, noResults }: SongSelectProps) {
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const carouselRef = useRef<CarouselHandle>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setSize(current => (current.width === width && current.height === height ? current : { width, height }))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])
  const grid = measure(size.width || 1200, size.height || 760)

  const allIds = useMemo(() => new Set(groups.flatMap(group => group.lessons.map(lesson => lesson.course.id))), [groups])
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
  // Track which item the user has explicitly interacted with in this visit, so clicking an auto-selected
  // course (such as a Just Made course on first load) selects/confirms it instead of immediately opening it.
  const userPickedKeyRef = useRef<string | null>(null)

  const key = chosenKey && allIds.has(courseIdOf(chosenKey) ?? '') ? chosenKey : firstChoice(groups, lastPlayedId)
  const expandedId = courseIdOf(key)
  useEffect(() => {
    rememberedKey = key
  }, [key])

  const { items, height: layoutHeight } = useMemo(() => layOut(groups, expandedId), [groups, expandedId])
  const choices = useMemo(() => choosable(items), [items])
  const chosen = choices.find(item => item.key === key) ?? null
  const chosenCourse = chosen?.lesson ?? null

  const flash = useCallback((itemKey: string) => {
    carouselRef.current?.flash(itemKey)
  }, [])

  const start = useCallback(
    (item: Selectable) => (item.kind === 'lesson' ? onOpen(item.lesson, item.lessonId) : onOpen(item.lesson)),
    [onOpen],
  )

  // First click selects (or confirms an auto-selected item); a second click on the already-picked item opens it.
  const activate = useCallback(
    (item: Selectable) => {
      flash(item.key)
      if (item.key === key && userPickedKeyRef.current === item.key) {
        start(item)
      } else {
        userPickedKeyRef.current = item.key
        setChosenKey(item.key)
      }
    },
    [flash, key, start],
  )

  const selectLessonFromDetails = useCallback(
    (lessonId: string) => {
      if (!chosenCourse) return
      const targetKey = `lesson:${chosenCourse.course.id}:${lessonId}`
      const targetItem = choices.find(item => item.key === targetKey)
      if (!targetItem) return
      activate(targetItem)
    },
    [activate, choices, chosenCourse],
  )

  // Keyboard traversal and activation, with typing routed directly to search.
  const latest = useRef({ choices, key, chosen, expandedId, query, start, flash, unit: grid.unit, height: size.height })
  latest.current = { choices, key, chosen, expandedId, query, start, flash, unit: grid.unit, height: size.height }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const stage = stageRef.current
      if (!stage || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (typeof stage.checkVisibility === 'function' && !stage.checkVisibility()) return
      const target = event.target
      const inSearch = target === searchRef.current
      if (!(target === document.body || (target instanceof Node && stage.contains(target)))) return
      const { choices, key, chosen, expandedId, query, start, flash, unit, height } = latest.current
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

  const status = chosenCourse ? courseStatus(chosenCourse, lastPlayedId) : null
  const next = chosenCourse ? getNextLessonForCourse(chosenCourse.site) : null
  const difficulty =
    chosen?.kind === 'lesson'
      ? { index: chosen.lessonIndex, chosen: true }
      : { index: next && chosenCourse && getCourseState(chosenCourse.course) !== 'finished' ? next.lessonNumber - 1 : 0, chosen: false }
  const startLabel = !chosenCourse
    ? 'Start'
    : chosen?.kind === 'lesson'
      ? 'Start Lesson'
      : { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' }[getCourseState(chosenCourse.course)]

  const handleStart = useCallback(() => {
    if (!chosen) return
    flash(chosen.key)
    start(chosen)
  }, [chosen, flash, start])

  const style = {
    ...easingVars(),
    '--u': `${grid.unit}px`,
    '--list-w': `${grid.list}px`,
    '--wedges-w': `${grid.wedges}px`,
  } as CSSProperties

  return (
    <div ref={stageRef} className="osu-song-select" data-phone={grid.phone || undefined} data-ready={size.width > 0 || undefined} style={style} data-testid="library-song-select">
      <BackgroundScreenBeatmap lesson={chosenCourse} />

      <div className="osu-song-select-carousel-column">
        {choices.length > 0 ? (
          <Carousel
            ref={carouselRef}
            items={items}
            layoutHeight={layoutHeight}
            selectedKey={key}
            lastPlayedId={lastPlayedId}
            unit={grid.unit}
            phone={grid.phone}
            reduced={reduced}
            onActivate={activate}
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
          <button type="button" className="osu-browse-button sx-pressable" onClick={onBrowseAll} data-testid="library-browse-all">
            <Compass aria-hidden="true" />
            Browse All
          </button>
        </div>
      </div>

      {!grid.phone && chosenCourse && status && (
        <div className="osu-song-select-wedges">
          <div className="osu-song-select-wedges-inner">
            <BeatmapTitleWedge
              lesson={chosenCourse}
              status={status}
              difficulty={difficulty}
              startLabel={startLabel}
              onStart={handleStart}
              onDetails={() => onDetails(chosenCourse)}
              onSeeCard={onSeeCard && getCourseState(chosenCourse.course) === 'finished' ? () => onSeeCard(chosenCourse) : undefined}
            />
            <BeatmapDetailsArea>
              <BeatmapMetadataWedge
                lesson={chosenCourse}
                selectedLessonId={chosen?.kind === 'lesson' ? chosen.lessonId : null}
                onSelectLesson={selectLessonFromDetails}
              />
            </BeatmapDetailsArea>
          </div>
        </div>
      )}

      {grid.phone && chosen && chosenCourse && (
        <div className="osu-footer">
          <span className="osu-footer-course">
            <span className="osu-footer-course-name">{chosen.kind === 'lesson' ? chosenCourse.site.lessons[chosen.lessonIndex]?.name : chosenCourse.course.name}</span>
          </span>
          <button type="button" className="osu-start-button sx-pressable" onClick={handleStart} data-testid="carousel-open">
            <Play aria-hidden="true" fill="currentColor" strokeWidth={0} />
            {startLabel}
          </button>
        </div>
      )}
    </div>
  )
}
