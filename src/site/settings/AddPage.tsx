import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, FileUp, Link2, Wrench } from 'lucide-react'
import { isSafeSvgIcon, type SyntaxPackageManifest } from '../../core/packages'
import { useInstalledPackages, useRegistryStore } from '../../core/registry'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { CourseCover } from '../components/CourseCover'
import { truncateSearchQuote } from '../library/libraryModel'
import { logInfo, logWarn } from '../log'
import type { SearchCatalogStatus } from '../search/searchModel'
import { Slot } from '../slots/Slot'
import { markHasHadCourse } from '../welcome/welcomeRule'
import {
  buildAddCatalogEntries,
  filterAddCatalogEntries,
  readAddPreviewMode,
  type AddCatalogEntry,
} from './addData'
import { AddImportPanel, type AddImportMode } from './AddImportPanel'
import { cleanExtensionName } from './extensionsData'
import { SettingsStateBlock } from './SettingsStates'
import { formatCountWithUnit } from './settingsModel'
import './settings.css'

export interface AddPageProps {
  searchValue: string
  onSearchChange: (next: string) => void
  catalogItems: readonly SyntaxPackageManifest[]
  catalogStatus: SearchCatalogStatus
  isOffline: boolean
  onRetryCatalog: () => void
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  entriesOverride?: AddCatalogEntry[]
}

type AddKindFilter = 'all' | 'course' | 'tool'

const KIND_FILTER_CHOICES: readonly CapsuleChoice<AddKindFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Courses' },
  { value: 'tool', label: 'Tools' },
]

export function AddPage({
  searchValue,
  onSearchChange,
  catalogItems,
  catalogStatus,
  isOffline,
  onRetryCatalog,
  onNavigate,
  onNotice,
  entriesOverride,
}: AddPageProps) {
  const records = useInstalledPackages()
  const installPackage = useRegistryStore(s => s.installPackage)

  // Capture what was already installed when Add opened so newly added items keep
  // their place on Add marked "Added" until Add is next opened (SITE.md section 3).
  const initialInstalledIdsRef = useRef<Set<string> | null>(null)
  if (initialInstalledIdsRef.current === null) {
    initialInstalledIdsRef.current = new Set(records.map(r => r.manifest.id))
  }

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
      logWarn('add', 'add.catalog_failed', 'Could not reach the community catalogue.')
    }
  }, [effectiveOffline, effectiveStatus])

  const installedNowSet = useMemo(
    () => new Set(records.map(r => r.manifest.id)),
    [records],
  )

  const allEntries = useMemo(() => {
    if (entriesOverride) return entriesOverride
    return buildAddCatalogEntries(catalogItems, initialInstalledIdsRef.current ?? new Set())
  }, [entriesOverride, catalogItems])

  const hasCourses = useMemo(() => allEntries.some(e => e.kind === 'course'), [allEntries])
  const hasTools = useMemo(() => allEntries.some(e => e.kind === 'tool'), [allEntries])
  const showKindFilter = !effectiveOffline && effectiveStatus === 'ready' && hasCourses && hasTools

  const activeKindFilter: AddKindFilter = showKindFilter ? kindFilter : 'all'

  const filteredEntries = useMemo(
    () => filterAddCatalogEntries(allEntries, searchValue, activeKindFilter),
    [allEntries, searchValue, activeKindFilter],
  )

  const isNarrowed = searchValue.trim().length > 0 || activeKindFilter !== 'all'

  const handleInstallManifest = useCallback(
    (
      manifest: SyntaxPackageManifest,
      source: 'local-file' | 'community',
      startAfter: boolean,
    ): { ok: true } | { ok: false; error: string } => {
      const result = installPackage(manifest, {
        source,
        catalogPool: [...catalogItems],
        skipSignInCheck: true,
      })
      if (!result.ok) {
        logWarn('add', 'add.install_failed', `Could not add ${manifest.name}.`, {
          id: manifest.id,
          error: result.error,
        })
        return {
          ok: false,
          error: "Couldn't add that item on this device. Check that it is a valid Syntax file.",
        }
      }

      if (manifest.kind === 'course') {
        markHasHadCourse()
      }
      setSessionAddedIds(prev => {
        const next = new Set(prev)
        next.add(manifest.id)
        return next
      })

      const displayName = cleanExtensionName(manifest)
      logInfo('add', 'add.item_added', `Added ${displayName}.`, {
        id: manifest.id,
        kind: manifest.kind,
        source,
      })
      onNotice?.(`${displayName} added`)

      if (manifest.kind === 'course') {
        if (startAfter) {
          onNavigate(`/course/${encodeURIComponent(manifest.id)}`)
        } else if (source === 'local-file' || importMode !== null) {
          onNavigate(`/library?added=${encodeURIComponent(manifest.id)}`)
        }
      } else if (source === 'local-file' || importMode !== null) {
        onNavigate('/settings/extensions')
      }

      return { ok: true }
    },
    [installPackage, catalogItems, onNotice, onNavigate, importMode],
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
    handleInstallManifest(entry.manifest, 'community', false)
  }

  const isLoading = !effectiveOffline && effectiveStatus === 'loading'
  const isFailed = !effectiveOffline && effectiveStatus === 'failed'
  const hideCount = effectiveOffline || isFailed || (!isLoading && allEntries.length === 0)

  const unitSingular = hasTools && !hasCourses ? 'tool' : hasTools ? 'item' : 'course'
  const unitPlural = hasTools && !hasCourses ? 'tools' : hasTools ? 'items' : 'courses'

  const countText = isLoading
    ? 'Loading courses'
    : hideCount
      ? ''
      : formatCountWithUnit(
          filteredEntries.length,
          allEntries.length,
          isNarrowed,
          unitSingular,
          unitPlural,
        )

  return (
    <section className="sx-set-page" data-testid="page-add">
      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Add</h1>
        {countText && (
          <span
            className="sx-set-count sx-set-num"
            aria-live="polite"
            data-testid="add-count"
          >
            {countText}
          </span>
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
          subtitle="Finding courses needs a connection. A course in a file can still be added."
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
          aria-label="Loading courses"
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
          subtitle="Your courses still work. You can still add one from a file."
          primaryLabel="Try again"
          onPrimary={onRetryCatalog}
          secondaryLabel="From a file"
          onSecondary={() => setImportMode('file')}
          testId="add-state-failed"
          role="alert"
        />
      ) : allEntries.length === 0 ? (
        <SettingsStateBlock
          art="empty"
          title="You already have every course in the list"
          subtitle="You can still add a course from a file or a link."
          primaryLabel="Open your Library"
          onPrimary={() => onNavigate('/library')}
          testId="add-state-all-added"
        />
      ) : filteredEntries.length === 0 ? (
        <SettingsStateBlock
          art="search"
          title={`No course matches "${truncateSearchQuote(searchValue.trim(), 20)}"`}
          subtitle="Check the spelling, or add a course from a file or a link."
          primaryLabel="Clear search"
          onPrimary={() => {
            onSearchChange('')
            setKindFilter('all')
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
            const safeSvg =
              entry.kind === 'tool' && isSafeSvgIcon(entry.manifest.iconSvg)
                ? entry.manifest.iconSvg
                : null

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
                        {safeSvg ? (
                          <span
                            className="sx-tool-icon-svg"
                            dangerouslySetInnerHTML={{ __html: safeSvg }}
                          />
                        ) : (
                          <Wrench size={20} strokeWidth={1.8} />
                        )}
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
                    {isAdded && <Check size={15} strokeWidth={2.2} aria-hidden="true" />}
                    <span>{isAdded ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Slot name="add.end" className="sx-add-end-slot" />

      <AddImportPanel
        mode={importMode}
        isOffline={effectiveOffline}
        onClose={() => setImportMode(null)}
        onInstallManifest={handleInstallManifest}
      />
    </section>
  )
}
