import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, FileUp, Link2, Wrench } from 'lucide-react'
import {
  installSiteExtension,
  useSiteCourses,
  type ParsedExtensionDraft,
} from '../courses'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { CourseCover } from '../components/CourseCover'
import { SearchField } from '../components/SearchField'
import { truncateSearchQuote } from '../library/libraryModel'
import { logInfo, logWarn } from '../log'
import type { SearchCatalogStatus } from '../search/searchModel'
import { Slot } from '../slots/Part'
import { CountMark } from '../ui/countMark'
import { markHasHadCourse } from '../welcome/welcomeRule'
import {
  buildAddCatalogEntries,
  filterAddCatalogEntries,
  getSampleAvailableTools,
  readAddPreviewMode,
  type AddCatalogEntry,
} from './addData'
import { AddImportPanel, type AddImportMode } from './AddImportPanel'
import { SettingsStateBlock } from './SettingsStates'
import { formatCountWithUnit } from './settingsModel'
import './settings.css'

export interface AddPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  catalogStatus: SearchCatalogStatus
  isOffline: boolean
  onRetryCatalog: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  entriesOverride?: AddCatalogEntry[]
  samplesOverride?: boolean
}

type AddKindFilter = 'all' | 'course' | 'tool'

function readIsPhoneViewport(): boolean {
  if (typeof window === 'undefined') return false
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 639px)').matches
  }
  return window.innerWidth < 640
}

const KIND_FILTER_CHOICES: readonly CapsuleChoice<AddKindFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Courses' },
  { value: 'tool', label: 'Tools' },
]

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
  const [isPhone, setIsPhone] = useState<boolean>(readIsPhoneViewport)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsPhone(mq.matches)
    sync()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync)
      return () => mq.removeEventListener('change', sync)
    }
    mq.addListener(sync)
    return () => mq.removeListener(sync)
  }, [])

  const [sessionAddedIds, setSessionAddedIds] = useState<Set<string>>(() => new Set())
  const [kindFilter, setKindFilter] = useState<AddKindFilter>('all')
  const [importMode, setImportMode] = useState<AddImportMode>(null)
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

  const activeKindFilter: AddKindFilter = showKindFilter ? kindFilter : 'all'

  const filteredEntries = useMemo(
    () => filterAddCatalogEntries(allEntries, searchValue, activeKindFilter),
    [allEntries, searchValue, activeKindFilter],
  )

  const isNarrowed = searchValue.trim().length > 0 || activeKindFilter !== 'all'

  const handleInstallDraft = useCallback(
    (
      draft: ParsedExtensionDraft,
      source: 'file' | 'link',
      startAfter: boolean,
    ): { ok: true } | { ok: false; error: string } => {
      const result = installSiteExtension({
        id: draft.id,
        kind: draft.kind,
        name: draft.name,
        subject: draft.subject,
        author: draft.author,
        quietLine: draft.quietLine,
        cover: draft.cover,
        lessons: draft.lessons,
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
      onNotice?.(`${draft.name} added`)

      if (draft.kind === 'course') {
        if (startAfter) {
          const firstLessonId =
            result.record.lessons?.[0]?.id ?? draft.lessons?.[0]?.id ?? 'lesson-1'
          onNavigate(
            `/course/${encodeURIComponent(result.record.id)}/lesson/${encodeURIComponent(firstLessonId)}`,
          )
        } else {
          onNavigate(`/library?added=${encodeURIComponent(result.record.id)}`)
        }
      } else {
        onNavigate('/settings/extensions')
      }

      return { ok: true }
    },
    [onNotice, onNavigate],
  )

  const handleAddEntry = (entry: AddCatalogEntry) => {
    const isAdded = sessionAddedIds.has(entry.id) || installedNowSet.has(entry.id)
    if (isAdded) {
      if (entry.kind === 'course') {
        onNavigate(`/library?added=${encodeURIComponent(entry.id)}`)
      } else {
        onNavigate('/settings/extensions')
      }
      return
    }

    const result = installSiteExtension({
      id: entry.id,
      kind: entry.kind,
      name: entry.name,
      subject: entry.subject,
      author: entry.author,
      quietLine: entry.quietLine,
      cover: entry.cover,
      lessons: entry.lessons,
      source: entry.isSample ? 'sample' : 'device',
      isSample: entry.isSample,
    })
    if (!result.ok) return

    if (entry.kind === 'course') {
      markHasHadCourse()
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
    onNotice?.(`${entry.name} added`)
  }

  const isLoading = !effectiveOffline && effectiveStatus === 'loading'
  const isFailed = !effectiveOffline && effectiveStatus === 'failed'
  const hideCount = effectiveOffline || isFailed || (!isLoading && allEntries.length === 0)

  const unitSingular = hasTools && !hasCourses ? 'tool' : hasTools ? 'item' : 'course'
  const unitPlural = hasTools && !hasCourses ? 'tools' : hasTools ? 'items' : 'courses'

  const countText = isLoading
    ? 'Loading courses and tools'
    : hideCount
      ? ''
      : formatCountWithUnit(
          filteredEntries.length,
          allEntries.length,
          isNarrowed,
          unitSingular,
          unitPlural,
        )

  const hasAnyInstalled = installedCourses.length > 0
  const trimmedSearch = searchValue.trim()

  return (
    <section className="sx-set-page sx-add-page" data-testid="page-add">
      <div className="sx-add-search-row" data-testid="add-search-row">
        <SearchField
          inputRef={addSearchInputRef}
          value={searchValue}
          onChange={onSearchChange}
          mode="add"
          showShortcutHint={false}
          onNavigate={onNavigate}
          collapsibleOnPhone={isPhone}
        />
      </div>

      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Add</h1>
        {countText && (
          <CountMark
            aria-live="polite"
            data-testid="add-count"
          >
            {countText}
          </CountMark>
        )}
        <div className="sx-set-title-actions">
          <button
            type="button"
            className="sx-set-quiet-choice sx-pressable"
            data-testid="add-from-file-trigger"
            onClick={() => setImportMode('file')}
          >
            <FileUp size={15} strokeWidth={2} aria-hidden="true" />
            <span>From a file</span>
          </button>
          <button
            type="button"
            className="sx-set-quiet-choice sx-pressable"
            data-testid="add-from-link-trigger"
            onClick={() => setImportMode('link')}
          >
            <Link2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>From a link</span>
          </button>
        </div>
      </header>

      {showKindFilter && (
        <div className="sx-add-filter-row">
          <CapsuleControl
            choices={KIND_FILTER_CHOICES}
            value={activeKindFilter}
            onChange={setKindFilter}
            ariaLabel="Filter catalogue"
            testId="add-kind-filter"
          />
        </div>
      )}

      {effectiveOffline ? (
        <SettingsStateBlock
          art="offline"
          title="You're offline"
          subtitle="Finding courses and tools needs a connection. You can still add one from a file."
          primaryLabel="From a file"
          onPrimary={() => setImportMode('file')}
          secondaryLabel="Try again"
          onSecondary={onRetryCatalog}
          testId="add-state-offline"
          role="status"
        />
      ) : isLoading ? (
        <ul
          className="sx-item-list"
          aria-label="Loading courses and tools"
          data-testid="add-state-loading"
        >
          {Array.from({ length: 5 }, (_, idx) => (
            <li key={idx} className="sx-item-row" aria-hidden="true">
              <div className="sx-item-main">
                <div className="sx-add-skel-thumb" />
                <div className="sx-add-skel-lines">
                  <div className="sx-add-skel-title" />
                  <div className="sx-add-skel-sub" />
                </div>
              </div>
              <div className="sx-add-skel-btn" />
            </li>
          ))}
        </ul>
      ) : isFailed ? (
        <SettingsStateBlock
          art="failed"
          title="Can't reach the list right now"
          subtitle="Your courses and tools still work. You can still add one from a file."
          primaryLabel="Try again"
          onPrimary={onRetryCatalog}
          secondaryLabel="From a file"
          onSecondary={() => setImportMode('file')}
          testId="add-state-failed"
          role="alert"
        />
      ) : allEntries.length === 0 ? (
        hasAnyInstalled ? (
          <SettingsStateBlock
            art="empty"
            title="You already have everything in the list"
            subtitle="You can still add a course or tool from a file or a link."
            primaryLabel="Open your Library"
            onPrimary={() => onNavigate('/library')}
            testId="add-state-all-added"
          />
        ) : (
          <SettingsStateBlock
            art="empty"
            title="Nothing in the list yet"
            subtitle="You can still add a course or tool from a file or a link."
            primaryLabel="From a file"
            onPrimary={() => setImportMode('file')}
            secondaryLabel="From a link"
            onSecondary={() => setImportMode('link')}
            testId="add-state-empty"
          />
        )
      ) : filteredEntries.length === 0 ? (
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
          primaryLabel={trimmedSearch ? 'Clear search' : 'Show all'}
          onPrimary={() => {
            onSearchChange('')
            setKindFilter('all')
            if (trimmedSearch) {
              requestAnimationFrame(() => {
                addSearchInputRef.current?.focus()
              })
            }
          }}
          testId="add-state-nothing-found"
        />
      ) : (
        <ul
          className="sx-item-list"
          role="list"
          aria-label="Courses and tools you can add"
          data-testid="add-catalog-list"
        >
          {filteredEntries.map(entry => {
            const isAdded = sessionAddedIds.has(entry.id) || installedNowSet.has(entry.id)

            return (
              <li
                key={entry.id}
                className="sx-item-row is-single-action"
                data-testid={`add-row-${entry.id}`}
                data-added={isAdded ? 'true' : 'false'}
              >
                <div className="sx-item-main">
                  <div className="sx-item-thumb-add">
                    {entry.coverCourse ? (
                      <CourseCover
                        course={entry.coverCourse}
                        showBadgeSlot={false}
                        showProgressLine={false}
                      />
                    ) : (
                      <div className="sx-tool-icon-tile" aria-hidden="true">
                        <Wrench size={20} strokeWidth={1.8} />
                      </div>
                    )}
                  </div>

                  <div className="sx-item-text">
                    {isAdded && entry.kind === 'course' ? (
                      <a
                        href={`#/library?added=${encodeURIComponent(entry.id)}`}
                        className="sx-item-title-link"
                        title={entry.name}
                        onClick={event => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                          event.preventDefault()
                          onNavigate(`/library?added=${encodeURIComponent(entry.id)}`)
                        }}
                      >
                        {entry.name}
                      </a>
                    ) : (
                      <span className="sx-item-title" title={entry.name}>
                        {entry.name}
                      </span>
                    )}
                    <p className="sx-item-meta">{entry.quietLine}</p>
                  </div>
                </div>

                <div className="sx-item-actions">
                  <button
                    type="button"
                    className={`sx-item-action-btn sx-pressable${isAdded ? ' is-added' : ''}`}
                    aria-label={
                      isAdded
                        ? entry.kind === 'course'
                          ? `${entry.name} added, open in Library`
                          : `${entry.name} added, open in Extensions`
                        : `Add ${entry.name}`
                    }
                    data-testid={`add-action-${entry.id}`}
                    onClick={() => handleAddEntry(entry)}
                  >
                    {isAdded && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                    <span>{isAdded ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Slot id="add.end@1" model={{}} className="sx-add-end-slot" />

      <AddImportPanel
        mode={importMode}
        isOffline={effectiveOffline}
        onClose={() => setImportMode(null)}
        onInstallDraft={handleInstallDraft}
      />
    </section>
  )
}
