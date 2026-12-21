import { Compass, Search, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { lessonToFinishFirst } from '../../course/courseReading'
import { getNextLessonForCourse } from '../../courses'
import { courseColorVars } from '../../home/HomeDecor'
import type { PlayerSide } from '../../settings/settingsModel'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import { CourseList, type Selectable } from './CourseList'
import { choosable, HEIGHTS, layOut, type CourseGroup } from './listLayout'
import { PlayerRoom } from './PlayerRoom'
import './coursePlayer.css'

/** Below this width the player stands over the list instead of beside it. */
const PHONE_WIDTH = 720

/** The course chosen last, kept while Syntax is open, so coming back to the Library finds it again. */
let rememberedKey: string | null = null

export interface CoursePlayerProps {
  groups: readonly CourseGroup[]
  lastPlayedId: string | null
  initialCourseId?: string | null
  initialLessonId?: string | null
  /** The side of the screen the player is on; the list has the other. */
  playerSide?: PlayerSide
  query: string
  onQuery: (next: string) => void
  onOpen: (lesson: YourLesson, lessonId?: string) => void
  onDetails: (lesson: YourLesson) => void
  onSeeCard?: (lesson: YourLesson) => void
  onBrowseAll: () => void
  /** Shown in the list's place when nothing matches. */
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

/** What to go on with comes first: the courses you are in the middle of, the last one played at their head. */
function inOrder(groups: readonly CourseGroup[], lastPlayedId: string | null): readonly CourseGroup[] {
  const continuing = groups.find(group => group.state === 'in-progress')
  if (!continuing) return groups
  const isLast = (lesson: YourLesson) => lesson.course.id === lastPlayedId
  const lessons = [...continuing.lessons.filter(isLast), ...continuing.lessons.filter(lesson => !isLast(lesson))]
  return [{ ...continuing, lessons }, ...groups.filter(group => group !== continuing)]
}

function firstChoice(groups: readonly CourseGroup[]): string | null {
  const first = groups.find(group => group.lessons.length > 0)?.lessons[0]
  return first ? recommendedKeyForCourse(first) : null
}

function courseIdOf(key: string | null): string | null {
  return key?.split(':')[1] ?? null
}

/** Not Started and Finished begin folded, except the one holding the course that is chosen, or a list with nothing else. */
function foldedAtFirst(groups: readonly CourseGroup[], chosenId: string | null): ReadonlySet<string> {
  const quiet = groups.filter(group => group.state === 'not-started' || group.state === 'finished')
  if (quiet.length === groups.length) return new Set(quiet.slice(1).map(group => group.state))
  return new Set(quiet.filter(group => !group.lessons.some(lesson => lesson.course.id === chosenId)).map(group => group.state))
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

/**
 * The Library as a course player: your courses in a list that follows the wheel, the keys and the finger, and beside it
 * the chosen one as a room in its own colour with its lessons and one key to start. Up and Down go through the list, Left
 * and Right through the lessons of the course, Page Up and Page Down from course to course, and typing searches.
 */
export function CoursePlayer({
  groups: given,
  lastPlayedId,
  initialCourseId,
  initialLessonId,
  playerSide = 'right',
  query,
  onQuery,
  onOpen,
  onDetails,
  onSeeCard,
  onBrowseAll,
  noResults,
}: CoursePlayerProps) {
  const groups = useMemo(() => inOrder(given, lastPlayedId), [given, lastPlayedId])
  const reduced = usePrefersReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry!.contentRect.width)
      const height = Math.round(entry!.contentRect.height)
      // Hidden behind another page it has no size; it keeps the last one, so nothing is laid out again on the way back.
      if (width > 0 && height > 0) setSize(now => (now.width === width && now.height === height ? now : { width, height }))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])
  const phone = (size.width || 1280) < PHONE_WIDTH
  const unit = phone ? 1 : Math.max(1, Math.min(1.5, (size.height || 800) / 760))

  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() =>
    foldedAtFirst(groups, initialCourseId ?? courseIdOf(rememberedKey) ?? courseIdOf(firstChoice(groups))),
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
    requestedKey ?? (rememberedKey && allIds.has(courseIdOf(rememberedKey) ?? '') ? rememberedKey : firstChoice(groups)),
  )
  useEffect(() => {
    if (requestedKey) setChosenKey(requestedKey)
  }, [requestedKey])
  // Track explicit user selection so clicking an auto-selected Just Made course confirms selection instead of immediately opening it.
  const userPickedKeyRef = useRef<string | null>(null)
  // A course that left the list (removed, or filtered out) gives way to the first one there is.
  const key = chosenKey && allIds.has(courseIdOf(chosenKey) ?? '') ? chosenKey : firstChoice(groups)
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
  // The player keeps the chosen course even while the section it is in is folded.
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
            next: false,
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

  const toggleGroup = useCallback(
    (groupState: string) => {
      setCollapsedGroups(prev => {
        const next = new Set(prev)
        if (next.has(groupState)) next.delete(groupState)
        else next.add(groupState)
        return next
      })
    },
    [],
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
    [expandedId, key, start],
  )

  // From the player: the lesson beside this one, wherever the list is.
  const pickLesson = (index: number) => {
    const step = chosenCourse?.site.lessons[index]
    if (!chosenCourse || !step) return
    const next = `lesson:${chosenCourse.course.id}:${step.id}`
    userPickedKeyRef.current = next
    setExpandedCourseId(chosenCourse.course.id)
    setChosenKey(next)
  }

  const latest = useRef({ choices, key, chosen, expandedId, query, start, pickLesson })
  latest.current = { choices, key, chosen, expandedId, query, start, pickLesson }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const stage = stageRef.current
      if (!stage || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (document.querySelector('[data-testid="lesson-cover"]')) return
      if (typeof stage.checkVisibility === 'function' && !stage.checkVisibility()) return
      const target = event.target
      const inSearch = target === searchRef.current
      // Keys belong to the player only when nothing else, such as a sheet, holds the focus.
      if (!(target === document.body || (target instanceof Node && stage.contains(target)))) return
      const { choices, key, chosen, expandedId, query, start, pickLesson } = latest.current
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
      switch (event.key) {
        case 'ArrowDown':
          return select(choices[Math.min(choices.length - 1, index + 1)])
        case 'ArrowUp':
          return select(choices[Math.max(0, index - 1)])
        case 'ArrowRight':
        case 'ArrowLeft': {
          if (inSearch || !chosen) return
          event.preventDefault()
          const next = getNextLessonForCourse(chosen.lesson.site)
          const at = chosen.kind === 'lesson' ? chosen.lessonIndex : next.lessonNumber - 1
          return pickLesson(at + (event.key === 'ArrowRight' ? 1 : -1))
        }
        case 'PageDown':
          return select(sets[Math.min(sets.length - 1, setIndex + 1)])
        case 'PageUp':
          return select(sets[Math.max(0, setIndex - 1)])
        case 'Home':
          if (inSearch) return
          return select(choices[0])
        case 'End':
          if (inSearch) return
          return select(choices.at(-1))
        case 'Enter':
          if (!chosen) return
          event.preventDefault()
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

  const lessonIndex = (() => {
    if (chosen?.kind === 'lesson') return chosen.lessonIndex
    const next = chosenCourse ? getNextLessonForCourse(chosenCourse.site) : null
    return next && chosenCourse && getCourseState(chosenCourse.course) !== 'finished' ? next.lessonNumber - 1 : 0
  })()
  const lockedBy = chosen?.kind === 'lesson' && chosenCourse ? lessonToFinishFirst(chosenCourse.site, chosen.lessonId) : null
  const startLabel = !chosenCourse
    ? 'Start'
    : lockedBy
      ? `Finish Lesson ${lockedBy.number}`
      : chosen?.kind === 'lesson' && chosenCourse.site.progress.completedLessonIds.includes(chosen.lessonId)
        ? 'Open Again'
      : chosen?.kind === 'lesson' && getCourseState(chosenCourse.course) === 'not-started'
        ? 'Start Lesson'
        : { 'not-started': 'Start', 'in-progress': 'Continue', finished: 'Open Again' }[getCourseState(chosenCourse.course)]

  return (
    <div
      ref={stageRef}
      className="sx-player"
      data-phone={phone || undefined}
      data-side={playerSide}
      data-ready={size.width > 0 || undefined}
      style={{ ...(chosenCourse ? courseColorVars(chosenCourse.course.hue) : undefined), '--u': `${unit}px` } as CSSProperties}
      data-testid="course-player"
    >
      <div className="sx-player-list">
        <div className="sx-player-tools">
          <label className="sx-player-search">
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
              <button type="button" onClick={() => onQuery('')} aria-label="Clear Search">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
          <button type="button" className="sx-player-find" onClick={onBrowseAll} data-testid="library-browse-all">
            <Compass aria-hidden="true" />
            Find More
          </button>
        </div>
        {items.length > 0 ? (
          <CourseList
            items={items}
            layoutHeight={layoutHeight}
            selectedKey={key}
            unit={unit}
            phone={phone}
            reduced={reduced}
            mirrored={playerSide === 'right' && !phone}
            onActivate={activate}
            onToggleGroup={toggleGroup}
          />
        ) : (
          <div className="sx-player-none">{noResults}</div>
        )}
      </div>

      {chosenCourse && chosen && (
        <PlayerRoom
          lesson={chosenCourse}
          lessonIndex={lessonIndex}
          startLabel={startLabel}
          onStart={() => start(chosen)}
          onPickLesson={pickLesson}
          onDetails={() => onDetails(chosenCourse)}
          onSeeCard={onSeeCard && (() => onSeeCard(chosenCourse))}
        />
      )}
    </div>
  )
}
