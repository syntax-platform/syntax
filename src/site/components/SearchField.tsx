import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Search, X } from 'lucide-react'
import { logInfo } from '../core/log'
import {
  buildSearchGroups,
  extractCourseIdFromPath,
  filterRecentForRoute,
  getCourseLessonsForEmptyPanel,
  suggestCourses,
  type SearchGroupId,
  type SearchRecentEntry,
  type SearchSettingAction,
} from '../search/searchModel'
import type { SearchIndexData } from '../search/searchData'
import {
  buildNavigableItems,
  getOptionElementId,
  SearchPanel,
  type SearchNavigableItem,
} from '../search/SearchPanel'
import { useOverlayPresence } from '../ui/overlayPresence'
import '../search/search.css'

export interface SiteSearchContext {
  routePath: string
  index: SearchIndexData
  soundOn: boolean
  onSettingAction: (action: SearchSettingAction) => void
  onRecordRecent?: (entry: Omit<SearchRecentEntry, 'openedAt'>) => void
}

export interface SearchFieldProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (next: string) => void
  mode: 'global' | 'library' | 'add'
  showShortcutHint: boolean
  onNavigate: (path: string) => void
  globalOpenSignal?: number
  focusSignal?: number
  collapsibleOnPhone?: boolean
  /** In the desk bar: one round button that opens into a field over the empty room at its left. */
  inDeskBar?: boolean
  onLibraryKeyAction?: (action: 'enter' | 'down') => void
  searchContext?: SiteSearchContext
}

const EMPTY_INDEX: SearchIndexData = {
  installedCourses: [],
  lessons: [],
  catalogCourses: [],
  settings: [],
  recent: [],
  catalogStatus: 'ready',
  isOffline: false,
}

function detectMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent ??
    ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

export function SearchField({
  inputRef,
  value,
  onChange,
  mode,
  showShortcutHint,
  onNavigate,
  globalOpenSignal = 0,
  focusSignal = 0,
  collapsibleOnPhone = false,
  inDeskBar = false,
  onLibraryKeyAction,
  searchContext,
}: SearchFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const queryLogTimerRef = useRef<number | null>(null)
  const [open, setOpen] = useState(false)
  const [phoneExpanded, setPhoneExpanded] = useState(false)
  const [forcedGlobalOpen, setForcedGlobalOpen] = useState(false)
  const [expandedGroupId, setExpandedGroupId] = useState<SearchGroupId | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const lastSignalRef = useRef(globalOpenSignal)
  const lastFocusSignalRef = useRef(focusSignal)
  const isMac = useMemo(detectMacPlatform, [])
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const panelId = `sx-search-panel-${rawId}`

  const placeholder =
    mode === 'library'
      ? 'Search Library'
      : mode === 'add'
        ? 'Search courses and tools'
        : 'Search'

  const isInPlaceMode = mode === 'library' || mode === 'add'

  useEffect(() => {
    if (globalOpenSignal > lastSignalRef.current) {
      lastSignalRef.current = globalOpenSignal
      setForcedGlobalOpen(true)
      setPhoneExpanded(true)
      setOpen(true)
      setExpandedGroupId(null)
      setActiveIndex(0)
      requestAnimationFrame(() => {
        const input = inputRef.current
        if (input && input.offsetParent !== null) {
          input.focus()
        }
      })
    }
  }, [globalOpenSignal, inputRef])

  useLayoutEffect(() => {
    if (focusSignal <= lastFocusSignalRef.current) return
    if (collapsibleOnPhone && !phoneExpanded) {
      // The collapsed search renders a button. Focus after the input mounts.
      setPhoneExpanded(true)
      return
    }

    lastFocusSignalRef.current = focusSignal
    if (!isInPlaceMode) setOpen(true)
    setExpandedGroupId(null)
    setActiveIndex(0)
    inputRef.current?.focus({ preventScroll: true })
    inputRef.current?.select()
  }, [focusSignal, collapsibleOnPhone, phoneExpanded, isInPlaceMode, inputRef])

  useEffect(() => {
    if (!isInPlaceMode) {
      setForcedGlobalOpen(false)
    }
  }, [isInPlaceMode])

  const routePath = searchContext?.routePath
  const prevRoutePathRef = useRef(routePath)
  useEffect(() => {
    if (routePath !== undefined && prevRoutePathRef.current !== routePath) {
      prevRoutePathRef.current = routePath
      setOpen(false)
      setPhoneExpanded(false)
      setForcedGlobalOpen(false)
      setExpandedGroupId(null)
      if (document.activeElement === inputRef.current) {
        inputRef.current?.blur()
      }
    }
  }, [routePath, inputRef])

  useEffect(() => {
    return () => {
      if (queryLogTimerRef.current !== null) {
        window.clearTimeout(queryLogTimerRef.current)
      }
    }
  }, [])

  const allowsPanel = !isInPlaceMode || forcedGlobalOpen
  const showPanel = open && allowsPanel
  const panelPresence = useOverlayPresence<HTMLDivElement>(showPanel)

  const index = searchContext?.index ?? EMPTY_INDEX

  const { groups, totalMatches } = useMemo(
    () =>
      buildSearchGroups({
        query: value,
        installedCourses: index.installedCourses,
        lessons: index.lessons,
        catalogCourses: index.catalogCourses,
        settings: index.settings,
        isOffline: index.isOffline,
        catalogStatus: index.catalogStatus,
      }),
    [
      value,
      index.installedCourses,
      index.lessons,
      index.catalogCourses,
      index.settings,
      index.isOffline,
      index.catalogStatus,
    ],
  )

  const isLoadingCatalog = !index.isOffline && index.catalogStatus === 'loading'

  const currentCourseId = useMemo(() => extractCourseIdFromPath(routePath), [routePath])

  const courseLessons = useMemo(
    () => getCourseLessonsForEmptyPanel(index.lessons, currentCourseId),
    [index.lessons, currentCourseId],
  )

  const courseLessonsLabel = useMemo(() => {
    const first = courseLessons[0]
    if (!first) return 'In this course'
    return `Lessons in ${first.courseName}`
  }, [courseLessons])

  const shownCourseLessonPaths = useMemo(
    () => new Set(courseLessons.map(lesson => lesson.path)),
    [courseLessons],
  )

  const filteredRecent = useMemo(
    () => filterRecentForRoute(index.recent, currentCourseId, shownCourseLessonPaths),
    [index.recent, currentCourseId, shownCourseLessonPaths],
  )

  // Before typing, the panel offers the last things opened from search (never listing the
  // course the person is already inside). A person who has not searched yet sees their own
  // courses instead of an empty prompt, most recently opened first.
  const hasRecent = index.recent.length > 0
  const suggestions = useMemo(
    () =>
      hasRecent
        ? filteredRecent.slice(0, 5)
        : suggestCourses(index.installedCourses, 4, currentCourseId),
    [hasRecent, filteredRecent, index.installedCourses, currentCourseId],
  )

  const navigableItems = useMemo(
    () =>
      buildNavigableItems(
        value,
        suggestions,
        groups,
        expandedGroupId,
        totalMatches,
        isLoadingCatalog,
        courseLessons,
      ),
    [value, suggestions, groups, expandedGroupId, totalMatches, isLoadingCatalog, courseLessons],
  )

  // Reset expanded group and highlight first row whenever query changes
  useEffect(() => {
    setExpandedGroupId(null)
    setActiveIndex(0)
  }, [value])

  // Clamp activeIndex if list length changes
  useEffect(() => {
    if (navigableItems.length === 0) {
      setActiveIndex(-1)
    } else if (activeIndex < 0 || activeIndex >= navigableItems.length) {
      setActiveIndex(0)
    }
  }, [navigableItems.length, activeIndex])

  // On Library/Classes, search smoothly glides from the round icon into compact mode.
  const deskCompactLibrary = inDeskBar && mode === 'library' && !forcedGlobalOpen
  const deskOpen =
    inDeskBar &&
    (phoneExpanded || showPanel || deskCompactLibrary || (isInPlaceMode && value.length > 0))

  useEffect(() => {
    if (!showPanel && !deskOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setPhoneExpanded(false)
        setForcedGlobalOpen(false)
        setExpandedGroupId(null)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [showPanel, deskOpen])

  function restorePreviousFocus() {
    if (collapsibleOnPhone) {
      triggerRef.current?.focus()
      return
    }
    const prev = previousFocusRef.current
    previousFocusRef.current = null
    if (inDeskBar && !prev) {
      triggerRef.current?.focus()
      return
    }
    if (prev && prev.isConnected && !containerRef.current?.contains(prev)) {
      prev.focus()
    } else {
      inputRef.current?.blur()
    }
  }

  function closePanel(shouldRestoreFocus = false) {
    if ((collapsibleOnPhone || inDeskBar) && shouldRestoreFocus) {
      flushSync(() => {
        setOpen(false)
        setPhoneExpanded(false)
        setForcedGlobalOpen(false)
        setExpandedGroupId(null)
      })
      restorePreviousFocus()
      return
    }
    setOpen(false)
    setPhoneExpanded(false)
    setForcedGlobalOpen(false)
    setExpandedGroupId(null)
    if (shouldRestoreFocus) {
      restorePreviousFocus()
    }
  }

  function handleExpandFromIcon() {
    flushSync(() => {
      setPhoneExpanded(true)
      if (!isInPlaceMode) {
        setOpen(true)
      }
      setExpandedGroupId(null)
      setActiveIndex(0)
    })
    inputRef.current?.focus({ preventScroll: true })
    inputRef.current?.select()
  }

  function handleSelectItem(item: SearchNavigableItem) {
    if (queryLogTimerRef.current !== null) {
      window.clearTimeout(queryLogTimerRef.current)
      queryLogTimerRef.current = null
    }
    if (item.kind === 'course-lesson') {
      logInfo('course', 'course.lesson_opened', `Opened lesson "${item.lesson.title}" from search.`, {
        courseId: item.lesson.courseId,
        lessonId: item.lesson.id,
        lessonName: item.lesson.title,
        source: 'search-course-lessons',
      })
      const parentCourse = index.installedCourses.find(c => c.id === item.lesson.courseId)
      searchContext?.onRecordRecent?.({
        id: `lesson:${item.lesson.courseId}:${item.lesson.id}`,
        kind: 'lesson',
        title: item.lesson.title,
        meta: `Lesson in ${item.lesson.courseName}`,
        path: item.lesson.path,
        hue: parentCourse?.hue ?? 'blue',
        art: parentCourse?.art ?? 'slope',
      })
      closePanel(false)
      onChange('')
      onNavigate(item.lesson.path)
      return
    }
    if (item.kind === 'recent') {
      logInfo('search', 'search.result_selected', `Selected recent "${item.entry.title}".`, {
        kind: item.entry.kind,
        id: item.entry.id,
        path: item.entry.path,
      })
      searchContext?.onRecordRecent?.({
        id: item.entry.id,
        kind: item.entry.kind,
        title: item.entry.title,
        meta: item.entry.meta,
        path: item.entry.path,
        hue: item.entry.hue,
        art: item.entry.art,
      })
      closePanel(false)
      onChange('')
      onNavigate(item.entry.path)
      return
    }

    if (item.kind === 'nothing-found-add') {
      closePanel(false)
      onChange('')
      onNavigate('/add')
      return
    }

    const { row } = item
    if (row.kind === 'see-all') {
      setExpandedGroupId(row.groupId)
      setActiveIndex(0)
      inputRef.current?.focus()
      return
    }

    if (row.kind === 'setting') {
      logInfo('search', 'search.setting_triggered', `Ran setting "${row.setting.action}".`, {
        action: row.setting.action,
        query: value,
      })
      closePanel(false)
      onChange('')
      searchContext?.onSettingAction(row.setting.action)
      return
    }

    if (row.kind === 'your-course' || row.kind === 'more-to-add') {
      logInfo('course', 'course.opened', `Opened course "${row.course.name}" from search.`, {
        courseId: row.course.id,
        courseName: row.course.name,
        source: 'search',
        query: value,
      })
      searchContext?.onRecordRecent?.({
        id: row.course.id,
        kind: 'course',
        title: row.course.name,
        meta: 'Course',
        path: row.path,
        hue: row.course.hue,
        art: row.course.art,
      })
      closePanel(false)
      onChange('')
      onNavigate(row.path)
      return
    }

    if (row.kind === 'lesson') {
      logInfo('course', 'course.lesson_opened', `Opened lesson "${row.lesson.title}" from search.`, {
        courseId: row.lesson.courseId,
        lessonId: row.lesson.id,
        lessonName: row.lesson.title,
        source: 'search',
        query: value,
      })
      const parentCourse = index.installedCourses.find(c => c.id === row.lesson.courseId)
      searchContext?.onRecordRecent?.({
        id: `lesson:${row.lesson.courseId}:${row.lesson.id}`,
        kind: 'lesson',
        title: row.lesson.title,
        meta: `Lesson in ${row.lesson.courseName}`,
        path: row.path,
        hue: parentCourse?.hue ?? 'blue',
        art: parentCourse?.art ?? 'slope',
      })
      closePanel(false)
      onChange('')
      onNavigate(row.path)
    }
  }

  const activeDescendant =
    showPanel && activeIndex >= 0 && activeIndex < navigableItems.length
      ? getOptionElementId(panelId, activeIndex)
      : undefined

  const isPhoneExpanded = !collapsibleOnPhone || phoneExpanded || showPanel || value.length > 0
  const showPhoneCancel = showPanel || (collapsibleOnPhone && isPhoneExpanded)

  if (collapsibleOnPhone && !isPhoneExpanded) {
    return (
      <div ref={containerRef} className="sx-search-field-shell is-phone-collapsed">
        <button
          ref={triggerRef}
          type="button"
          className="sx-icon-btn sx-search-icon-trigger"
          aria-label={placeholder}
          aria-expanded={false}
          data-testid="phone-search-trigger"
          data-search-mode={mode}
          onClick={handleExpandFromIcon}
        >
          <Search size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    )
  }

  const input = (
    <input
      ref={inputRef}
      type="search"
      role={allowsPanel ? 'combobox' : undefined}
      aria-autocomplete={allowsPanel ? 'list' : undefined}
      aria-controls={showPanel ? panelId : undefined}
      aria-activedescendant={activeDescendant}
      aria-expanded={allowsPanel ? showPanel : undefined}
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      className="sx-search-input"
      onFocus={event => {
        const from = event.relatedTarget as HTMLElement | null
        if (from && !containerRef.current?.contains(from)) {
          previousFocusRef.current = from
        }
        if (!isInPlaceMode) {
          setOpen(true)
        }
      }}
      onChange={event => {
        const nextVal = event.target.value
        onChange(nextVal)
        if (queryLogTimerRef.current !== null) {
          window.clearTimeout(queryLogTimerRef.current)
          queryLogTimerRef.current = null
        }
        const trimmed = nextVal.trim()
        if (trimmed.length >= 2) {
          queryLogTimerRef.current = window.setTimeout(() => {
            queryLogTimerRef.current = null
            logInfo('search', 'search.query_submitted', `Searched for "${trimmed}".`, {
              query: trimmed,
              mode,
            })
          }, 350)
        }
        if (!isInPlaceMode || forcedGlobalOpen) {
          setOpen(true)
        }
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown') {
          if (showPanel) {
            event.preventDefault()
            if (navigableItems.length > 0) {
              setActiveIndex(prev => Math.min(navigableItems.length - 1, Math.max(0, prev + 1)))
            }
          } else if (mode === 'library') {
            event.preventDefault()
            onLibraryKeyAction?.('down')
          }
          return
        }

        if (event.key === 'ArrowUp') {
          if (showPanel) {
            event.preventDefault()
            if (navigableItems.length > 0) {
              setActiveIndex(prev => Math.max(0, prev - 1))
            }
          }
          return
        }

        if (event.key === 'Enter') {
          if (showPanel && activeIndex >= 0 && navigableItems[activeIndex]) {
            event.preventDefault()
            handleSelectItem(navigableItems[activeIndex]!)
          } else if (mode === 'library' && !showPanel) {
            event.preventDefault()
            onLibraryKeyAction?.('enter')
          }
          return
        }

        if (event.key === 'Escape') {
          event.preventDefault()
          if (value) {
            onChange('')
            setExpandedGroupId(null)
          } else {
            closePanel(true)
          }
        }
      }}
    />
  )

  return (
    <div
      ref={containerRef}
      className={`sx-search-field-shell${collapsibleOnPhone && isPhoneExpanded ? ' is-phone-expanded' : ''}${inDeskBar ? ' is-desk' : ''}${deskCompactLibrary ? ' is-compact-library' : ''}`}
      onBlur={event => {
        if (!showPanel && !deskOpen) return
        const nextFocus = event.relatedTarget as Node | null
        if (nextFocus && !containerRef.current?.contains(nextFocus)) {
          closePanel(false)
        }
      }}
    >
      {inDeskBar && (
        <button
          ref={triggerRef}
          type="button"
          className="sx-search-desk-trigger"
          aria-label={placeholder}
          aria-expanded={deskOpen}
          title={showShortcutHint ? `${placeholder} (${isMac ? '⌘ K' : 'Ctrl K'})` : undefined}
          data-testid="desk-search-trigger"
          onClick={handleExpandFromIcon}
        />
      )}
      <div
        className={`sx-search-wrap${showPanel || deskOpen || (collapsibleOnPhone && isPhoneExpanded) ? ' is-open' : ''}`}
        data-search-mode={mode}
      >
        {inDeskBar && (
          <span className="sx-search-outline" aria-hidden="true">
            <span className="sx-search-outline-edge" />
            <span className="sx-search-outline-cap" />
          </span>
        )}
        <Search size={18} strokeWidth={2} className="sx-site-search-icon" aria-hidden="true" />
        {inDeskBar ? <span className="sx-search-words">{input}</span> : input}
        {value && (
          <button
            type="button"
            className="sx-site-search-clear"
            aria-label="Clear Search"
            onClick={() => {
              onChange('')
              setExpandedGroupId(null)
              inputRef.current?.focus()
            }}
          >
            <X size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}

        {panelPresence.present && (
          <SearchPanel
            panelId={panelId}
            panelState={panelPresence.state}
            panelNodeRef={panelPresence.setNode}
            onPanelAnimationEnd={panelPresence.onAnimationEnd}
            query={value}
            courseLessons={courseLessons}
            courseLessonsLabel={courseLessonsLabel}
            recent={suggestions}
            recentLabel={hasRecent ? 'Recent' : 'Your Courses'}
            groups={groups}
            totalMatches={totalMatches}
            expandedGroupId={expandedGroupId}
            activeIndex={activeIndex}
            isOffline={index.isOffline}
            catalogStatus={index.catalogStatus}
            soundOn={searchContext?.soundOn ?? true}
            onHoverIndex={setActiveIndex}
            onSelectItem={handleSelectItem}
            onExitExpandedGroup={() => {
              setExpandedGroupId(null)
              setActiveIndex(0)
              inputRef.current?.focus()
            }}
            onClose={() => closePanel(true)}
          />
        )}
      </div>

      {showPhoneCancel && (
        <button
          type="button"
          className="sx-search-phone-cancel sx-pressable"
          data-testid="search-phone-cancel"
          onClick={() => {
            onChange('')
            closePanel(true)
          }}
        >
          Cancel
        </button>
      )}
    </div>
  )
}
