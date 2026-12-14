import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowLeftRight, BookOpen, GraduationCap, Layers, Plus } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { Key } from '../ui/key'
import type { School } from './shelf/model'
import { SchoolCrest } from './shelf/schoolCatalog'

export type LibraryViewMode =
  | { kind: 'classes' }
  | { kind: 'library' }
  | { kind: 'school'; schoolId: string }
  | { kind: 'class'; classId: string }

export interface LibraryTopBarProps {
  mode: LibraryViewMode
  hasClasses: boolean
  schools: readonly School[]
  earnedCardCount: number
  hideHeaderActions?: boolean
  onSelectMode: (next: LibraryViewMode) => void
  onAddClass: () => void
  onAddCourse: () => void
  onOpenCollection: () => void
}

interface TabItem {
  id: string
  label: string
  mode: LibraryViewMode
  school?: School
}

/**
 * Single-row 3D top bar for Library & Classes:
 * - Raised 3D tabs: Classes, then one per school (clicking each school switches straight to it)
 * - Dedicated raised 3D button to swap between Classes and Full Library (never a settings icon)
 * - Add a Class right beside Add Course in the same row
 * - Compact 3D icon leading to the full Card Collection on Profile
 * - Zero count badge beside the title and zero double stacking
 */
export function LibraryTopBar({
  mode,
  hasClasses,
  schools,
  earnedCardCount,
  hideHeaderActions = false,
  onSelectMode,
  onAddClass,
  onAddCourse,
  onOpenCollection,
}: LibraryTopBarProps) {
  const tabListRef = useRef<HTMLDivElement>(null)
  const [narrowLabel, setNarrowLabel] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 520px)')
    const sync = () => setNarrowLabel(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  const tabs = useMemo<TabItem[]>(() => {
    if (!hasClasses) return []
    const items: TabItem[] = [
      { id: 'classes', label: 'Classes', mode: { kind: 'classes' } },
    ]
    for (const school of schools) {
      items.push({
        id: `school:${school.id}`,
        label: school.name,
        mode: { kind: 'school', schoolId: school.id },
        school,
      })
    }
    return items
  }, [hasClasses, schools])

  const activeTabId =
    mode.kind === 'classes' || mode.kind === 'class'
      ? 'classes'
      : mode.kind === 'school'
        ? `school:${mode.schoolId}`
        : null

  const onTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (tabs.length < 2) return
      if (
        event.key !== 'ArrowRight' &&
        event.key !== 'ArrowLeft' &&
        event.key !== 'Home' &&
        event.key !== 'End'
      ) {
        return
      }
      event.preventDefault()
      const currentIdx = Math.max(0, tabs.findIndex(t => t.id === activeTabId))
      const nextIdx =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : event.key === 'ArrowRight'
              ? (currentIdx + 1) % tabs.length
              : (currentIdx - 1 + tabs.length) % tabs.length
      const target = tabs[nextIdx]
      if (!target) return
      onSelectMode(target.mode)
      requestAnimationFrame(() => {
        tabListRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[nextIdx]?.focus()
      })
    },
    [tabs, activeTabId, onSelectMode],
  )

  const inFullLibrary = mode.kind === 'library'

  return (
    <header className="sx-lib-topbar" data-testid="library-top-bar">
      <div className="sx-lib-topbar-left">
        {hasClasses ? (
          <div
            ref={tabListRef}
            className="sx-lib-tab-strip"
            role="tablist"
            aria-label="Classes and Schools"
            onKeyDown={onTabKeyDown}
          >
            {tabs.map((tab, idx) => {
              const selected = tab.id === activeTabId
              const huePair = tab.school ? COURSE_HUE_LINE_COLORS[tab.school.colour] : null
              const style = huePair
                ? ({
                    '--tab-c-l': huePair.light,
                    '--tab-c-d': huePair.dark,
                  } as CSSProperties)
                : undefined

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected || (activeTabId === null && idx === 0) ? 0 : -1}
                  className={`sx-lib-3d-tab${selected ? ' is-active' : ''}${tab.school ? ' is-school' : ''}`}
                  style={style}
                  data-testid={
                    tab.school
                      ? `library-tab-school-${tab.school.id}`
                      : 'library-tab-classes'
                  }
                  onClick={() => onSelectMode(tab.mode)}
                >
                  <span className="sx-lib-3d-tab-face">
                    {tab.school ? (
                      <span className="sx-lib-tab-crest" aria-hidden="true">
                        <SchoolCrest mark={tab.school.mark} size={15} />
                      </span>
                    ) : (
                      <GraduationCap size={16} strokeWidth={2.2} aria-hidden="true" />
                    )}
                    <span className="sx-lib-tab-text">{tab.label}</span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <h1 className="sx-lib-title">Library</h1>
        )}
      </div>

      {!hideHeaderActions && (
        <div className="sx-lib-topbar-actions" data-testid="library-top-actions">
          {hasClasses && (
            <button
              type="button"
              className={`sx-lib-3d-tab sx-lib-swap-btn${inFullLibrary ? ' is-active' : ''}`}
              aria-pressed={inFullLibrary}
              data-testid="library-swap-full-library"
              onClick={() =>
                onSelectMode(inFullLibrary ? { kind: 'classes' } : { kind: 'library' })
              }
            >
              <span className="sx-lib-3d-tab-face">
                {inFullLibrary ? (
                  <ArrowLeftRight size={15} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <BookOpen size={15} strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>{inFullLibrary ? 'Back to Classes' : 'Full Library'}</span>
              </span>
            </button>
          )}

          <div className="sx-lib-add-pair" data-testid="library-add-pair">
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="library-add-class"
              onClick={onAddClass}
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span>{narrowLabel ? 'Add Class' : 'Add a Class'}</span>
            </Key>

            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="library-add-course"
              onClick={onAddCourse}
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span>Add Course</span>
            </Key>
          </div>

          <button
            type="button"
            className={`sx-key-tool sx-lib-cards-icon-btn${earnedCardCount > 0 ? ' has-cards' : ''}`}
            aria-label={
              earnedCardCount > 0
                ? `Card Collection, ${earnedCardCount} earned`
                : 'Card Collection'
            }
            title="Card Collection"
            data-testid="library-cards-collection-icon"
            onClick={onOpenCollection}
          >
            <span>
              <Layers size={18} strokeWidth={2.2} aria-hidden="true" />
              {earnedCardCount > 0 && <i className="sx-lib-cards-dot" aria-hidden="true" />}
            </span>
          </button>
        </div>
      )}
    </header>
  )
}
