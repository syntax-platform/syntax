import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileUp, Link2 } from 'lucide-react'
import {
  installSiteExtension,
  useSiteCourses,
  type ParsedExtensionDraft,
} from '../courses'
import { courseIdToAdd } from '../courses/courseIds'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { SearchField } from '../components/SearchField'
import { truncateSearchQuote } from '../library/libraryModel'
import { logInfo, logWarn } from '../core/log'
import type { SearchCatalogStatus } from '../search/searchModel'
import { Slot } from '../slots/Part'
import { CourseCard } from '../ui/card'
import { CountMark } from '../ui/countMark'
import { markHasHadCourse } from '../welcome/hadCourse'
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

const KIND_FILTER_CHOICES: readonly CapsuleChoice<AddKindFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Lessons' },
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

  // Lessons are found and added on Community (N91); Add lists tools, and takes a lesson or a tool from a file or a link.
  const allEntries = useMemo(() => {
    if (entriesOverride) return entriesOverride
    return (initialCatalogRef.current ?? []).filter(entry => entry.kind === 'tool')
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
          // Map section 2: the notice after adding carries one action, "Start".
          onNotice?.(`${draft.name} added`, {
            label: 'Start',
            onPress: () => onNavigate(firstLessonPath),
          })
          onNavigate(`/library?added=${encodeURIComponent(result.record.id)}`)
        }
      } else {
        onNotice?.(`${draft.name} added`, {
          label: 'See it',
          onPress: () => onNavigate('/settings/courses'),
        })
        onNavigate('/settings/courses')
      }

      return { ok: true }
    },
    [onNotice, onNavigate],
  )

  const openEntry = (entry: AddCatalogEntry) => {
    if (entry.kind === 'course') {
      // Map journey 3: pressing a course on Add opens its Course page, whose lead reads
      // "Add and start" for a course the person does not have yet.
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
      onPress: () => onNavigate('/settings/courses'),
    })
  }

  const isLoading = !effectiveOffline && effectiveStatus === 'loading'
  const isFailed = !effectiveOffline && effectiveStatus === 'failed'
  const hideCount = effectiveOffline || isFailed || (!isLoading && allEntries.length === 0)

  const countText = isLoading
    ? 'Loading Tools'
    : hideCount
      ? ''
      : formatAddCount(filteredEntries.length, allEntries.length, isNarrowed, hasCourses, hasTools)

  const hasAnyInstalled = installedCourses.length > 0
  const trimmedSearch = searchValue.trim()

  return (
    <section className="sx-set-page sx-add-page" data-testid="page-add">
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
            <span>From a File</span>
          </button>
          <button
            type="button"
            className="sx-set-quiet-choice sx-pressable"
            data-testid="add-from-link-trigger"
            onClick={() => setImportMode('link')}
          >
            <Link2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>From a Link</span>
          </button>
        </div>
      </header>

      <p className="sx-add-community-line" data-testid="add-community-line">
        Looking for lessons?{' '}
        <a
          href="#/settings/community"
          data-testid="add-browse-community"
          onClick={event => {
            event.preventDefault()
            onNavigate('/settings/community')
          }}
        >
          Browse Community
        </a>
      </p>

      {showKindFilter && (
        <div className="sx-add-filter-row">
          <CapsuleControl
            choices={KIND_FILTER_CHOICES}
            value={activeKindFilter}
            onChange={setKindFilter}
            ariaLabel="Filter the List"
            testId="add-kind-filter"
          />
        </div>
      )}

      {effectiveOffline ? (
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
      ) : isLoading ? (
        <ul
          className="sx-add-grid"
          aria-label="Loading Tools"
          data-testid="add-state-loading"
        >
          {Array.from({ length: 5 }, (_, idx) => (
            <li key={idx} className="sx-add-grid-item" aria-hidden="true">
              <div className="sx-add-skel-cover" />
              <div className="sx-add-skel-title" />
            </li>
          ))}
        </ul>
      ) : isFailed ? (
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
      ) : allEntries.length === 0 ? (
        hasAnyInstalled ? (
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
          primaryLabel={trimmedSearch ? 'Clear Search' : 'Show All'}
          onPrimary={() => {
            onSearchChange('')
            setKindFilter('all')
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
              hue: 'neutral' as const,
              art: 'letter' as const,
            }
            const kindWord = entry.kind === 'course' ? 'course' : 'tool'
            const href =
              entry.kind === 'course' ? `#/course/${encodeURIComponent(entry.id)}` : undefined

            return (
              <li
                key={entry.id}
                className="sx-add-grid-item"
                data-testid={`add-row-${entry.id}`}
                data-added={isAdded ? 'true' : 'false'}
                data-kind={entry.kind}
              >
                <CourseCard
                  course={coverCourse}
                  href={href}
                  showProgressLine={false}
                  meta={isAdded ? 'Added' : '\u00A0'}
                  ariaLabel={`${entry.name}, ${kindWord}${isAdded ? ', added' : ''}`}
                  className="sx-add-card"
                  testId={`add-card-${entry.id}`}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    openEntry(entry)
                  }}
                />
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
          onNavigate('/settings/courses')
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
