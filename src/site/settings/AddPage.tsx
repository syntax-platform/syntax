import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Check, FileUp, Link2 } from 'lucide-react'
import {
  installSiteExtension,
  useSiteCourses,
  type ParsedExtensionDraft,
} from '../courses'
import { courseIdToAdd } from '../courses/courseIds'
import { coursePageHue } from '../components/courseColors'
import { CourseCover } from '../components/CourseCover'
import { SearchField } from '../components/SearchField'
import { coursePatternUrl } from '../course/coursePattern'
import { CourseObject, hasCourseObject } from '../course/pictures'
import { truncateSearchQuote } from '../library/libraryModel'
import { logInfo, logWarn } from '../core/log'
import type { SearchCatalogStatus } from '../search/searchModel'
import { Slot } from '../slots/Part'
import { CountMark } from '../ui/countMark'
import { Island } from '../ui/island'
import { dipKey, Key, PressFace, PressName } from '../ui/key'
import { markHasHadCourse } from '../welcome/welcomeRule'
import {
  buildAddCatalogEntries,
  filterAddCatalogEntries,
  formatAddCount,
  getSampleAvailableTools,
  readAddPreviewMode,
  type AddCatalogEntry,
} from './addData'
import { AddImportPanel, type AddImportMode } from './AddImportPanel'
import { AddToolSheet } from './AddToolSheet'
import { SettingsStateBlock } from './SettingsStates'
import './settings.css'

export interface AddPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  catalogStatus: SearchCatalogStatus
  isOffline: boolean
  onRetryCatalog: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string, action?: AddNoticeAction) => void
  entriesOverride?: AddCatalogEntry[]
  samplesOverride?: boolean
}

export interface AddNoticeAction {
  label: string
  onPress: () => void
}

type AddKindFilter = 'all' | 'course' | 'tool'

const KIND_FILTER_OPTIONS: readonly { value: AddKindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Courses' },
  { value: 'tool', label: 'Tools' },
]

function usePhoneViewport(): boolean {
  const [phone, setPhone] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    const onChange = () => setPhone(mq.matches)
    onChange()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    mq.addListener(onChange)
    return () => mq.removeListener(onChange)
  }, [])
  return phone
}

function showChoiceEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === 'Enter' && !event.repeat) dipKey(event.currentTarget)
}

function tileMetaLine(entry: AddCatalogEntry): string {
  if (entry.kind === 'tool') return 'Tool'
  const count = entry.lessons?.length ?? 0
  const parts: string[] = []
  if (entry.subject) parts.push(entry.subject)
  if (count > 0) parts.push(`${count} ${count === 1 ? 'Lesson' : 'Lessons'}`)
  return parts.length > 0 ? parts.join(' · ') : 'Course'
}

function AddTileGround({ courseId }: { courseId: string }) {
  const pattern = coursePatternUrl(courseId)
  return (
    <span
      className="sx-add-tile-ground"
      style={pattern ? ({ '--pattern': pattern } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  )
}

export function AddPage({
  searchValue,
  onSearchChange,
  catalogStatus,
  isOffline,
  onRetryCatalog,
  onNavigate,
  onNotice,
  entriesOverride,
  samplesOverride,
}: AddPageProps) {
  const { courses: installedCourses, available: availableCourses, extensions, samplesEnabled } =
    useSiteCourses({ samples: samplesOverride })

  // Capture what was already in Library or Extensions when Add opened so newly added
  // items keep their place marked "Added" until Add is next opened (SITE.md section 3).
  const initialInstalledIdsRef = useRef<Set<string> | null>(null)
  if (initialInstalledIdsRef.current === null) {
    initialInstalledIdsRef.current = new Set([
      ...installedCourses.map(c => c.id),
      ...extensions.map(e => e.id),
    ])
  }

  // Keep a snapshot of the catalog entries present when Add opened so clicking Add
  // does not immediately make the row vanish out from under the pointer.
  const initialCatalogRef = useRef<AddCatalogEntry[] | null>(null)
  const initialSamplesRef = useRef<boolean>(samplesEnabled)
  if (initialCatalogRef.current === null || initialSamplesRef.current !== samplesEnabled) {
    initialSamplesRef.current = samplesEnabled
    initialCatalogRef.current = buildAddCatalogEntries(
      availableCourses,
      initialInstalledIdsRef.current,
      samplesEnabled ? getSampleAvailableTools() : [],
    )
  }

  const addSearchInputRef = useRef<HTMLInputElement>(null)
  const searchInBar = usePhoneViewport()
  const [sessionAddedIds, setSessionAddedIds] = useState<Set<string>>(() => new Set())
  const [kindFilter, setKindFilter] = useState<AddKindFilter>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [importMode, setImportMode] = useState<AddImportMode>(null)
  // The tool being looked at stays set while its sheet closes, so the sheet never empties mid-slide.
  const [lookEntry, setLookEntry] = useState<AddCatalogEntry | null>(null)
  const [lookOpen, setLookOpen] = useState(false)
  const loggedStateRef = useRef<string | null>(null)

  const previewMode = useMemo(() => readAddPreviewMode(), [])

  const effectiveOffline = previewMode === 'offline' ? true : isOffline
  const effectiveStatus: SearchCatalogStatus =
    previewMode === 'failed'
      ? 'failed'
      : previewMode === 'loading'
        ? 'loading'
        : catalogStatus

  useEffect(() => {
    const key = effectiveOffline ? 'offline' : effectiveStatus
    if (loggedStateRef.current === key) return
    loggedStateRef.current = key
    if (effectiveOffline) {
      logWarn('add', 'add.offline', 'Add opened while offline. File import remains available.')
    } else if (effectiveStatus === 'failed') {
      logWarn('add', 'add.catalog_failed', 'Could not reach the course list.')
    }
  }, [effectiveOffline, effectiveStatus])

  const installedNowSet = useMemo(
    () => new Set([...installedCourses.map(c => c.id), ...extensions.map(e => e.id)]),
    [installedCourses, extensions],
  )

  const allEntries = useMemo(() => {
    if (entriesOverride) return entriesOverride
    return initialCatalogRef.current ?? []
  }, [entriesOverride, samplesEnabled])

  const hasCourses = useMemo(() => allEntries.some(e => e.kind === 'course'), [allEntries])
  const hasTools = useMemo(() => allEntries.some(e => e.kind === 'tool'), [allEntries])
  const showKindFilter = !effectiveOffline && effectiveStatus === 'ready' && hasCourses && hasTools

  const subjects = useMemo(() => {
    const found = new Set<string>()
    for (const entry of allEntries) {
      if (entry.kind === 'course' && entry.subject) found.add(entry.subject)
    }
    return [...found].sort((a, b) => a.localeCompare(b))
  }, [allEntries])

  const activeKindFilter: AddKindFilter = showKindFilter ? kindFilter : 'all'
  const showSubjectFilter =
    !effectiveOffline && effectiveStatus === 'ready' && activeKindFilter !== 'tool' && subjects.length >= 2
  const activeSubjectFilter = showSubjectFilter ? subjectFilter : 'all'

  const filteredEntries = useMemo(() => {
    const base = filterAddCatalogEntries(allEntries, searchValue, activeKindFilter)
    if (activeSubjectFilter === 'all') return base
    return base.filter(entry => entry.subject === activeSubjectFilter)
  }, [allEntries, searchValue, activeKindFilter, activeSubjectFilter])

  const isNarrowed =
    searchValue.trim().length > 0 || activeKindFilter !== 'all' || activeSubjectFilter !== 'all'

  const handleInstallDraft = useCallback(
    (
      draft: ParsedExtensionDraft,
      source: 'file' | 'link',
      startAfter: boolean,
    ): { ok: true } | { ok: false; error: string } => {
      const result = installSiteExtension({
        id: draft.doc ? courseIdToAdd(draft.doc) : draft.id,
        kind: draft.kind,
        name: draft.name,
        subject: draft.subject,
        author: draft.author,
        quietLine: draft.quietLine,
        cover: draft.cover,
        lessons: draft.lessons,
        doc: draft.doc,
        source,
        isSample: false,
      })
      if (!result.ok) {
        logWarn('add', 'add.install_failed', `Could not add ${draft.name}.`, {
          id: draft.id,
          error: result.error,
        })
        return {
          ok: false,
          error: "Couldn't add that item on this device. Check that it is a valid Syntax file.",
        }
      }

      if (draft.kind === 'course') {
        markHasHadCourse()
      }
      setSessionAddedIds(prev => {
        const next = new Set(prev)
        next.add(result.record.id)
        return next
      })

      logInfo('add', 'add.item_added', `Added ${draft.name}.`, {
        id: result.record.id,
        kind: draft.kind,
        source,
      })
      if (draft.kind === 'course') {
        const firstLessonId =
          result.record.lessons?.[0]?.id ?? draft.lessons?.[0]?.id ?? 'lesson-1'
        const firstLessonPath = `/course/${encodeURIComponent(result.record.id)}/lesson/${encodeURIComponent(firstLessonId)}`
        if (startAfter) {
          onNotice?.(`${draft.name} added`)
          onNavigate(firstLessonPath)
        } else {
          onNotice?.(`${draft.name} added`, {
            label: 'Start',
            onPress: () => onNavigate(firstLessonPath),
          })
          onNavigate(`/library?added=${encodeURIComponent(result.record.id)}`)
        }
      } else {
        onNotice?.(`${draft.name} added`, {
          label: 'See it',
          onPress: () => onNavigate('/settings/extensions'),
        })
        onNavigate('/settings/extensions')
      }

      return { ok: true }
    },
    [onNotice, onNavigate],
  )

  const openEntry = (entry: AddCatalogEntry) => {
    if (entry.kind === 'course') {
      logInfo('add', 'add.course_opened', `Opened ${entry.name} from Add.`, { id: entry.id })
      onNavigate(`/course/${encodeURIComponent(entry.id)}`)
      return
    }
    logInfo('add', 'add.tool_looked', `Looked at ${entry.name} before adding.`, { id: entry.id })
    setLookEntry(entry)
    setLookOpen(true)
  }

  const handleAddTool = (entry: AddCatalogEntry) => {
    const result = installSiteExtension({
      id: entry.id,
      kind: entry.kind,
      name: entry.name,
      subject: entry.subject,
      author: entry.author,
      quietLine: entry.quietLine,
      cover: entry.cover,
      lessons: entry.lessons,
      doc: entry.doc,
      source: entry.isSample ? 'sample' : 'device',
      isSample: entry.isSample,
    })
    if (!result.ok) {
      logWarn('add', 'add.install_failed', `Could not add ${entry.name}.`, {
        id: entry.id,
        error: result.error,
      })
      onNotice?.(`${entry.name} didn't add. Try again`)
      return
    }
    setSessionAddedIds(prev => {
      const next = new Set(prev)
      next.add(entry.id)
      return next
    })
    logInfo('add', 'add.item_added', `Added ${entry.name}.`, {
      id: entry.id,
      kind: entry.kind,
      source: entry.isSample ? 'sample' : 'device',
    })
    setLookOpen(false)
    onNotice?.(`${entry.name} added`, {
      label: 'See it',
      onPress: () => onNavigate('/settings/extensions'),
    })
  }

  const isLoading = !effectiveOffline && effectiveStatus === 'loading'
  const isFailed = !effectiveOffline && effectiveStatus === 'failed'
  const hideCount = effectiveOffline || isFailed || (!isLoading && allEntries.length === 0)

  const countText = isLoading
    ? 'Loading courses and tools'
    : hideCount
      ? ''
      : formatAddCount(filteredEntries.length, allEntries.length, isNarrowed, hasCourses, hasTools)

  const hasAnyInstalled = installedCourses.length > 0
  const trimmedSearch = searchValue.trim()

  return (
    <section className="sx-set-page sx-add-page" data-testid="page-add">
      <header className="sx-add-header">
        <div className="sx-add-header-copy">
          <div className="sx-set-title-row">
            <h1 className="sx-set-title">Add</h1>
            {countText && (
              <CountMark aria-live="polite" data-testid="add-count">
                {countText}
              </CountMark>
            )}
          </div>
          <p className="sx-set-subtitle">
            Pick a course or tool to open, or bring one from a file or link.
          </p>
        </div>

        <div className="sx-add-import-keys">
          <Key
            tone="quiet"
            size="small"
            width="words"
            data-testid="add-from-file-trigger"
            onClick={() => setImportMode('file')}
          >
            <FileUp size={16} strokeWidth={2} aria-hidden="true" />
            From a File
          </Key>
          <Key
            tone="quiet"
            size="small"
            width="words"
            data-testid="add-from-link-trigger"
            onClick={() => setImportMode('link')}
          >
            <Link2 size={16} strokeWidth={2} aria-hidden="true" />
            From a Link
          </Key>
        </div>
      </header>

      {(!searchInBar || showKindFilter || showSubjectFilter) && (
        <div className="sx-add-toolbar">
          {searchInBar ? null : (
            <div className="sx-add-search-row" data-testid="add-search-row">
              <SearchField
                inputRef={addSearchInputRef}
                value={searchValue}
                onChange={onSearchChange}
                mode="add"
                showShortcutHint={false}
                onNavigate={onNavigate}
              />
            </div>
          )}

          {showKindFilter && (
            <div
              className="sx-add-filter-keys"
              role="group"
              aria-label="Filter the List"
              data-testid="add-kind-filter"
            >
              {KIND_FILTER_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={activeKindFilter === option.value}
                  onKeyDown={showChoiceEnter}
                  onClick={() => {
                    setKindFilter(option.value)
                    if (option.value === 'tool') setSubjectFilter('all')
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {showSubjectFilter && (
            <div
              className="sx-add-subject-keys"
              role="group"
              aria-label="Filter by Subject"
              data-testid="add-subject-filter"
            >
              <button
                type="button"
                className="sx-key-choice"
                data-size="compact"
                aria-pressed={activeSubjectFilter === 'all'}
                onKeyDown={showChoiceEnter}
                onClick={() => setSubjectFilter('all')}
              >
                All Subjects
              </button>
              {subjects.map(subject => (
                <button
                  key={subject}
                  type="button"
                  className="sx-key-choice"
                  data-size="compact"
                  aria-pressed={activeSubjectFilter === subject}
                  onKeyDown={showChoiceEnter}
                  onClick={() => setSubjectFilter(subject)}
                >
                  {subject}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {effectiveOffline ? (
        <Island>
          <SettingsStateBlock
            art="offline"
            title="You're offline"
            subtitle="Finding courses and tools needs a connection. You can still add one from a file."
            primaryLabel="From a File"
            onPrimary={() => setImportMode('file')}
            secondaryLabel="Try Again"
            onSecondary={onRetryCatalog}
            testId="add-state-offline"
            role="status"
          />
        </Island>
      ) : isLoading ? (
        <ul
          className="sx-add-grid"
          aria-label="Loading courses and tools"
          data-testid="add-state-loading"
        >
          {Array.from({ length: 4 }, (_, idx) => (
            <li key={idx} className="sx-add-grid-item" aria-hidden="true">
              <div className="sx-add-skel-tile" />
            </li>
          ))}
        </ul>
      ) : isFailed ? (
        <Island>
          <SettingsStateBlock
            art="failed"
            title="Can't reach the list right now"
            subtitle="Your Courses and tools still work. You can still add one from a file."
            primaryLabel="Try Again"
            onPrimary={onRetryCatalog}
            secondaryLabel="From a File"
            onSecondary={() => setImportMode('file')}
            testId="add-state-failed"
            role="alert"
          />
        </Island>
      ) : allEntries.length === 0 ? (
        <Island>
          {hasAnyInstalled ? (
            <SettingsStateBlock
              art="empty"
              title="You already have everything in the list"
              subtitle="You can still add a course or tool from a file or a link."
              primaryLabel="Open Your Library"
              onPrimary={() => onNavigate('/library')}
              testId="add-state-all-added"
            />
          ) : (
            <SettingsStateBlock
              art="empty"
              title="Nothing in the List Yet"
              subtitle="You can still add a course or tool from a file or a link."
              primaryLabel="From a File"
              onPrimary={() => setImportMode('file')}
              secondaryLabel="From a Link"
              onSecondary={() => setImportMode('link')}
              testId="add-state-empty"
            />
          )}
        </Island>
      ) : filteredEntries.length === 0 ? (
        <Island>
          <SettingsStateBlock
            art="search"
            title={
              trimmedSearch
                ? `No matches for "${truncateSearchQuote(trimmedSearch, 20)}"`
                : activeKindFilter === 'tool'
                  ? 'No tools in the list'
                  : activeKindFilter === 'course'
                    ? 'No courses in the list'
                    : 'No matches'
            }
            subtitle={
              trimmedSearch
                ? 'Check the spelling, or add a course or tool from a file or a link.'
                : 'You can still add a course or tool from a file or a link.'
            }
            primaryLabel={trimmedSearch ? 'Clear Search' : 'Show All'}
            onPrimary={() => {
              onSearchChange('')
              setKindFilter('all')
              setSubjectFilter('all')
              if (trimmedSearch) {
                requestAnimationFrame(() => {
                  const field =
                    addSearchInputRef.current ??
                    document.querySelector<HTMLInputElement>(
                      '[data-testid="phone-top-bar"] input[type="search"]',
                    )
                  field?.focus()
                })
              }
            }}
            testId="add-state-nothing-found"
          />
        </Island>
      ) : (
        <ul
          className="sx-add-grid"
          role="list"
          aria-label="Courses and tools you can add"
          data-testid="add-catalog-list"
        >
          {filteredEntries.map(entry => {
            const isAdded = sessionAddedIds.has(entry.id) || installedNowSet.has(entry.id)
            const coverCourse = entry.coverCourse ?? {
              id: entry.id,
              name: entry.name,
              completedLessons: 0,
              totalLessons: 0,
              hasOpenedLesson: false,
              hue: 'blue' as const,
              art: 'letter' as const,
            }
            const huePair = coursePageHue(coverCourse.hue)
            const tileStyle = {
              '--course-l': huePair.light,
              '--course-d': huePair.dark,
            } as CSSProperties
            const kindWord = entry.kind === 'course' ? 'course' : 'tool'
            const href =
              entry.kind === 'course' ? `#/course/${encodeURIComponent(entry.id)}` : undefined
            const hasObj = entry.kind === 'course' && hasCourseObject(entry.id)
            const metaText = tileMetaLine(entry)

            return (
              <li
                key={entry.id}
                className="sx-add-grid-item"
                data-testid={`add-row-${entry.id}`}
                data-added={isAdded ? 'true' : 'false'}
                data-kind={entry.kind}
              >
                <PressFace
                  href={href}
                  role={href ? undefined : 'button'}
                  tabIndex={href ? undefined : 0}
                  feel="ready"
                  className={`sx-add-tile${hasObj ? ' has-object' : ' has-cover'}${isAdded ? ' is-added' : ''}`}
                  style={tileStyle}
                  aria-label={`${entry.name}, ${kindWord}${isAdded ? ', added' : ''}`}
                  data-testid={`add-card-${entry.id}`}
                  onClick={event => {
                    if (href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
                    event.preventDefault()
                    openEntry(entry)
                  }}
                  onKeyDown={event => {
                    if (event.key === ' ' || (!href && event.key === 'Enter')) {
                      event.preventDefault()
                      openEntry(entry)
                    }
                  }}
                >
                  {hasObj ? (
                    <>
                      <span className="sx-add-tile-art sx-lib-cover" aria-hidden="true">
                        <AddTileGround courseId={entry.id} />
                        <CourseObject courseId={entry.id} className="sx-add-tile-object" />
                      </span>
                      <span className="sx-add-tile-words">
                        <span className="sx-add-tile-name">
                          <PressName>{entry.name}</PressName>
                        </span>
                        <span className="sx-add-tile-meta">
                          {isAdded ? (
                            <span className="sx-add-tile-added">
                              <Check size={13} strokeWidth={3} aria-hidden="true" />
                              Added
                            </span>
                          ) : (
                            metaText
                          )}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="sx-add-tile-art is-cover" aria-hidden="true">
                        <CourseCover
                          course={coverCourse}
                          showBadgeSlot={false}
                          showProgressLine={false}
                        />
                      </span>
                      <span className="sx-add-tile-words is-cover-floor">
                        <span className="sx-add-tile-name">
                          <PressName>{entry.name}</PressName>
                        </span>
                        <span className="sx-add-tile-meta">
                          {isAdded ? (
                            <span className="sx-add-tile-added">
                              <Check size={13} strokeWidth={3} aria-hidden="true" />
                              Added
                            </span>
                          ) : (
                            metaText
                          )}
                        </span>
                      </span>
                    </>
                  )}
                </PressFace>
              </li>
            )
          })}
        </ul>
      )}

      <Slot id="add.end@1" model={{}} className="sx-add-end-slot" />

      <AddToolSheet
        open={lookOpen}
        entry={lookEntry}
        isAdded={Boolean(
          lookEntry && (sessionAddedIds.has(lookEntry.id) || installedNowSet.has(lookEntry.id)),
        )}
        onClose={() => setLookOpen(false)}
        onAdd={handleAddTool}
        onSeeIt={() => {
          setLookOpen(false)
          onNavigate('/settings/extensions')
        }}
      />

      <AddImportPanel
        mode={importMode}
        isOffline={effectiveOffline}
        onClose={() => setImportMode(null)}
        onInstallDraft={handleInstallDraft}
      />
    </section>
  )
}
