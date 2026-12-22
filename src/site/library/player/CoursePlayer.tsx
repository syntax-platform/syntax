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
import { choosable, HEIGHTS, INITIAL_REVEAL, layOut, type CourseGroup, type LessonReveal, type MoreAction } from './listLayout'
import { PlayerRoom } from './PlayerRoom'
import './coursePlayer.css'

/** On a phone, or a tablet held upright, the list has the screen and the room is a bar at the bottom with the key that starts the lesson. */
const isUpright = (width: number, height: number) => width < 720 || (width < 1024 && height > width)
/** What the bar at the top, the search and the bar at the bottom take of a phone's height. */
const PHONE_FRAME = 254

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

/** What needs your eye first: Just Made AI courses stay at the top, followed by Continue with the last played course at its head. */
function inOrder(groups: readonly CourseGroup[], lastPlayedId: string | null): readonly CourseGroup[] {
  const justMade = groups.filter(group => group.state === 'just-made')
  const continuing = groups.find(group => group.state === 'in-progress')
  if (!continuing) return groups
  const isLast = (lesson: YourLesson) => lesson.course.id === lastPlayedId
  const lessons = [...continuing.lessons.filter(isLast), ...continuing.lessons.filter(lesson => !isLast(lesson))]
  return [...justMade, { ...continuing, lessons }, ...groups.filter(group => group !== continuing && group.state !== 'just-made')]
}

function firstChoice(groups: readonly CourseGroup[]): string | null {
  const first = groups.find(group => group.lessons.length > 0)?.lessons[0]
  return first ? recommendedKeyForCourse(first) : null
}

function courseIdOf(key: string | null): string | null {
  return key?.split(':')[1] ?? null
}

/** Available vertical room (px) for the scrolling list itself, before or after first measure. */
function listViewportHeight(width: number, height: number): number {
  const w = width || (typeof window !== 'undefined' ? window.innerWidth : 1280)
  const h = height || (typeof window !== 'undefined' ? window.innerHeight : 800)
  return isUpright(w, h) ? Math.max(240, h - PHONE_FRAME) : Math.max(320, h - 64)
}

/**
 * Start with every section open when the whole library fits without scrolling;
 * otherwise open only the section holding the chosen course so the list stays focused.
 */
function initialCollapsedGroups(
  groups: readonly CourseGroup[],
  chosenId: string | null,
  listHeight: number,
  unit: number,
): ReadonlySet<string> {
  const allOpen = layOut(groups, chosenId, new Set(), chosenId).height * unit + 40 * unit
  if (allOpen <= listHeight) return new Set()
  const active =
    groups.find(group => group.lessons.some(lesson => lesson.course.id === chosenId))?.state ?? groups[0]?.state ?? null
  return new Set(groups.filter(group => group.state !== active).map(group => group.state))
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
  const phone = isUpright(size.width || 1280, size.height || 800)
  const unit = phone
    ? size.width < 600 ? 1 : 1.25
    : Math.max(0.8, Math.min(1.5, (size.height || 800) / 760, (size.width || 1280) / 1080))
  const listHeight = listViewportHeight(size.width, size.height)

  const [collapsedState, setCollapsedState] = useState<ReadonlySet<string>>(() =>
    initialCollapsedGroups(
      groups,
      initialCourseId ?? courseIdOf(rememberedKey) ?? courseIdOf(firstChoice(groups)),
      listHeight,
      unit,
    ),
  )
  // If courses arrived asynchronously after mount (empty on first render), re-evaluate initial fit once.
  const seededGroupsRef = useRef(groups.length > 0)
  useEffect(() => {
    if (!seededGroupsRef.current && groups.length > 0) {
      seededGroupsRef.current = true
      setCollapsedState(
        initialCollapsedGroups(
          groups,
          initialCourseId ?? courseIdOf(rememberedKey) ?? courseIdOf(firstChoice(groups)),
          listHeight,
          unit,
        ),
      )
    }
  }, [groups, initialCourseId, listHeight, unit])
  const allLessons = useMemo(() => groups.flatMap(group => group.lessons), [groups])
  const allIds = useMemo(() => new Set(allLessons.map(lesson => lesson.course.id)), [allLessons])
  const lessonByCourseId = useMemo(() => new Map(allLessons.map(lesson => [lesson.course.id, lesson])), [allLessons])
  const groupByCourseId = useMemo(() => {
    const map = new Map<string, string>()
    for (const group of groups) {
      for (const lesson of group.lessons) map.set(lesson.course.id, group.state)
    }
    return map
  }, [groups])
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
  const [prevSelectedCourseId, setPrevSelectedCourseId] = useState<string | null>(selectedCourseId)
  if (selectedCourseId !== prevSelectedCourseId) {
    setPrevSelectedCourseId(selectedCourseId)
    setExpandedCourseId(selectedCourseId)
  } else if (key?.startsWith('lesson:') && selectedCourseId && expandedCourseId !== selectedCourseId) {
    setExpandedCourseId(selectedCourseId)
  }
  const expandedId = expandedCourseId && allIds.has(expandedCourseId) ? expandedCourseId : null
  // Chunked lesson reveal state for the currently open course; resets cleanly when switching or collapsing.
  const [revealState, setRevealState] = useState<{ courseId: string | null; reveal: LessonReveal }>({
    courseId: expandedId,
    reveal: INITIAL_REVEAL,
  })
  const lessonReveal = revealState.courseId === expandedId ? revealState.reveal : INITIAL_REVEAL
  const chosenLessonId = key?.startsWith('lesson:') ? key.split(':')[2] ?? null : null

  const handleMoreLessons = useCallback((courseId: string, action: MoreAction) => {
    setRevealState(prev => {
      const base = prev.courseId === courseId ? prev.reveal : INITIAL_REVEAL
      let next: LessonReveal
      switch (action) {
        case 'after':
          next = { ...base, afterSteps: base.afterSteps + 1 }
          break
        case 'all':
          next = { beforeSteps: Infinity, afterSteps: Infinity }
          break
        case 'before':
          next = { ...base, beforeSteps: base.beforeSteps + 1 }
          break
        case 'before-all':
          next = { ...base, beforeSteps: Infinity }
          break
        case 'fewer':
          next = INITIAL_REVEAL
          break
      }
      return { courseId, reveal: next }
    })
  }, [])

  // Fit first, fold only when needed: keep other open sections open if everything still fits without scrolling;
  // otherwise minimize the other sections into their compact headers so this one stands cleanly in front of you.
  const openSection = useCallback(
    (prev: ReadonlySet<string>, groupState: string): ReadonlySet<string> => {
      const keepOthers = new Set(prev)
      keepOthers.delete(groupState)
      const combinedHeight =
        layOut(groups, expandedId, keepOthers, selectedCourseId, { selectedLessonId: chosenLessonId, lessonReveal }).height * unit + 40 * unit
      if (combinedHeight <= listHeight) return keepOthers
      return new Set(groups.filter(group => group.state !== groupState).map(group => group.state))
    },
    [groups, expandedId, selectedCourseId, chosenLessonId, lessonReveal, unit, listHeight],
  )

  const prevSyncedCourseRef = useRef<string | null>(selectedCourseId)
  useEffect(() => {
    if (selectedCourseId !== prevSyncedCourseRef.current) {
      prevSyncedCourseRef.current = selectedCourseId
      const ownerGroup = selectedCourseId ? groupByCourseId.get(selectedCourseId) ?? null : null
      if (ownerGroup) setCollapsedState(prev => (prev.has(ownerGroup) ? openSection(prev, ownerGroup) : prev))
    }
  }, [selectedCourseId, groupByCourseId, openSection])
  useEffect(() => {
    rememberedKey = key
  }, [key])

  // While searching, open every matching section so results are never hidden inside a folded group.
  const collapsedGroups = useMemo<ReadonlySet<string>>(
    () => (query.trim().length > 0 ? new Set() : collapsedState),
    [query, collapsedState],
  )

  const { items, height: layoutHeight } = useMemo(
    () => layOut(groups, expandedId, collapsedGroups, selectedCourseId, { selectedLessonId: chosenLessonId, lessonReveal }),
    [groups, expandedId, collapsedGroups, selectedCourseId, chosenLessonId, lessonReveal],
  )
  const choices = useMemo(() => choosable(items), [items])
  const chosenVisible = choices.find(item => item.key === key) ?? null
  // The player keeps the chosen course even while the section it is in is folded.
  const chosenCourse = chosenVisible?.lesson ?? (selectedCourseId ? lessonByCourseId.get(selectedCourseId) ?? null : null)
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
      setCollapsedState(prev => {
        if (!prev.has(groupState)) {
          const next = new Set(prev)
          next.add(groupState)
          return next
        }
        return openSection(prev, groupState)
      })
    },
    [openSection],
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
          setRevealState({ courseId: null, reveal: INITIAL_REVEAL })
          userPickedKeyRef.current = item.key
          setChosenKey(item.key)
          return
        }
        setExpandedCourseId(id)
        setRevealState({ courseId: id, reveal: INITIAL_REVEAL })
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

  const latest = useRef({ choices, key, chosen, expandedId, collapsedGroups, groups, groupByCourseId, query, start, pickLesson, openSection })
  latest.current = { choices, key, chosen, expandedId, collapsedGroups, groups, groupByCourseId, query, start, pickLesson, openSection }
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
      const { choices, key, chosen, expandedId, collapsedGroups, groups, groupByCourseId, query, start, pickLesson, openSection } = latest.current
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
      // Step into the adjacent section when arrows or Page Up/Down reach the end of the currently visible items.
      const stepGroup = (dir: 1 | -1) => {
        const currentGroupState =
          (chosen ? groupByCourseId.get(chosen.lesson.course.id) : null) ??
          groups.find(g => !collapsedGroups.has(g.state))?.state ??
          null
        const groupIdx = groups.findIndex(g => g.state === currentGroupState)
        if (groupIdx < 0) return false
        const nextGroup = groups[groupIdx + dir]
        const targetCourse = dir > 0 ? nextGroup?.lessons[0] : nextGroup?.lessons.at(-1)
        if (!nextGroup || !targetCourse) return false
        event.preventDefault()
        const nextKey = recommendedKeyForCourse(targetCourse)
        setCollapsedState(prev => openSection(prev, nextGroup.state))
        setExpandedCourseId(targetCourse.course.id)
        userPickedKeyRef.current = nextKey
        setChosenKey(nextKey)
        return true
      }
      switch (event.key) {
        case 'ArrowDown':
          if (index >= 0 && index === choices.length - 1 && stepGroup(1)) return
          return select(choices[Math.min(choices.length - 1, index + 1)])
        case 'ArrowUp':
          if (index === 0 && stepGroup(-1)) return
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
          if (setIndex >= 0 && setIndex === sets.length - 1 && stepGroup(1)) return
          return select(sets[Math.min(sets.length - 1, setIndex + 1)])
        case 'PageUp':
          if (setIndex === 0 && stepGroup(-1)) return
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
            lastPlayedId={lastPlayedId}
            unit={unit}
            phone={phone}
            reduced={reduced}
            mirrored={playerSide === 'right' && !phone}
            onActivate={activate}
            onToggleGroup={toggleGroup}
            onMoreLessons={handleMoreLessons}
          />
        ) : (
          <div className="sx-player-none">{noResults}</div>
        )}
      </div>

      {chosenCourse && chosen && (
        <PlayerRoom
          lesson={chosenCourse}
          lessonIndex={lessonIndex}
          lastPlayed={chosenCourse.course.id === lastPlayedId}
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
