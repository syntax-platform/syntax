import { useMemo, useState } from 'react'
import { Wrench } from 'lucide-react'
import { isSafeSvgIcon, type SyntaxPackageManifest } from '../../core/packages'
import {
  getDependentsOf,
  useInstalledPackages,
  useRegistryStore,
  type InstalledPackageRecord,
} from '../../core/registry'
import { CourseCover } from '../components/CourseCover'
import { logInfo } from '../log'
import { Slot } from '../slots/Slot'
import {
  buildExtensionItems,
  cleanExtensionName,
  readExtensionsPreviewMode,
  repairExtensionInRegistry,
  type ExtensionItemView,
} from './extensionsData'
import { ConfirmDialog, SettingsStateBlock } from './SettingsStates'
import { formatCountWithUnit } from './settingsModel'
import './settings.css'

export interface ExtensionsPageProps {
  onNavigate: (path: string) => void
  catalogItems?: readonly SyntaxPackageManifest[]
  onNotice?: (message: string) => void
  recordsOverride?: InstalledPackageRecord[]
  brokenReasonById?: Record<string, string>
}

export function ExtensionsPage({
  onNavigate,
  catalogItems = [],
  onNotice,
  recordsOverride,
  brokenReasonById,
}: ExtensionsPageProps) {
  const liveRecords = useInstalledPackages()
  const setPackageEnabled = useRegistryStore(s => s.setPackageEnabled)
  const uninstallPackage = useRegistryStore(s => s.uninstallPackage)

  const [pendingRemove, setPendingRemove] = useState<ExtensionItemView | null>(null)
  const [repairedOverrideIds, setRepairedOverrideIds] = useState<Set<string>>(() => new Set())

  const previewMode = useMemo(() => readExtensionsPreviewMode(), [])

  const records = useMemo(() => {
    if (recordsOverride) return recordsOverride
    if (previewMode === 'empty') return []
    return liveRecords
  }, [recordsOverride, previewMode, liveRecords])

  const effectiveBrokenMap = useMemo(() => {
    const map: Record<string, string> = {}
    if (previewMode === 'broken' && records[0]) {
      map[records[0].manifest.id] = "Stopped working on this device."
    }
    if (brokenReasonById) {
      Object.assign(map, brokenReasonById)
    }
    for (const fixedId of repairedOverrideIds) {
      delete map[fixedId]
    }
    return map
  }, [previewMode, records, brokenReasonById, repairedOverrideIds])

  const items = useMemo(
    () => buildExtensionItems(records, effectiveBrokenMap),
    [records, effectiveBrokenMap],
  )

  const courses = useMemo(() => items.filter(item => item.kind === 'course'), [items])
  const tools = useMemo(() => items.filter(item => item.kind === 'tool'), [items])
  const showGroupHeadings = courses.length > 0 && tools.length > 0

  const handleToggle = (item: ExtensionItemView) => {
    const nextEnabled = !item.record.enabled
    setPackageEnabled(item.id, nextEnabled)
    logInfo(
      'extensions',
      nextEnabled ? 'extensions.turned_on' : 'extensions.turned_off',
      `${item.name} turned ${nextEnabled ? 'on' : 'off'}.`,
      { id: item.id, kind: item.kind },
    )
    onNotice?.(nextEnabled ? `${item.name} is on` : `${item.name} is off`)
  }

  const handleRepair = (item: ExtensionItemView) => {
    repairExtensionInRegistry(item, catalogItems)
    setRepairedOverrideIds(prev => {
      const next = new Set(prev)
      next.add(item.id)
      return next
    })
    logInfo('extensions', 'extensions.repaired', `Repaired ${item.name}.`, {
      id: item.id,
      kind: item.kind,
    })
    onNotice?.(`${item.name} repaired`)
  }

  const handleConfirmRemove = () => {
    if (!pendingRemove) return
    const target = pendingRemove
    setPendingRemove(null)
    const res = uninstallPackage(target.id)
    if (res.ok) {
      logInfo('extensions', 'extensions.removed', `Removed ${target.name}.`, {
        id: target.id,
        kind: target.kind,
      })
      onNotice?.(`${target.name} removed`)
    }
  }

  const removeBody = useMemo(() => {
    if (!pendingRemove) return ''
    if (pendingRemove.kind === 'course') {
      return 'Removing keeps your progress. You can add it again later.'
    }
    const dependents = getDependentsOf(pendingRemove.id).map(r => cleanExtensionName(r.manifest))
    const depSentence =
      dependents.length > 0 ? ` Used by ${dependents.join(', ')}.` : ''
    return `Removing takes this tool off this device. You can add it again later.${depSentence}`
  }, [pendingRemove])

  const renderRow = (item: ExtensionItemView) => {
    const isBroken = Boolean(item.brokenReason)
    const isEnabled = item.record.enabled
    const quietLine = isBroken
      ? item.brokenReason!
      : isEnabled
        ? `${item.kindLabel}, ${item.authorLabel}`
        : `${item.kindLabel}, turned off`

    const safeSvg =
      item.kind === 'tool' && isSafeSvgIcon(item.record.manifest.iconSvg)
        ? item.record.manifest.iconSvg
        : null

    return (
      <li
        key={item.id}
        className="sx-item-row"
        data-testid={`extension-row-${item.id}`}
        data-extension-enabled={isEnabled ? 'true' : 'false'}
        data-extension-broken={isBroken ? 'true' : 'false'}
      >
        <div className="sx-item-main">
          <div className="sx-item-thumb-ext">
            {item.coverCourse ? (
              <CourseCover
                course={item.coverCourse}
                showBadgeSlot={false}
                showProgressLine={false}
              />
            ) : (
              <div
                className={`sx-tool-icon-tile${isEnabled ? '' : ' is-muted'}`}
                aria-hidden="true"
              >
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
            {item.kind === 'course' ? (
              <a
                href={`#/course/${encodeURIComponent(item.id)}`}
                className="sx-item-title-link"
                title={item.name}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate(`/course/${encodeURIComponent(item.id)}`)
                }}
              >
                {item.name}
              </a>
            ) : (
              <span className="sx-item-title" title={item.name}>
                {item.name}
              </span>
            )}
            <p className={`sx-item-meta${isBroken ? ' is-broken' : ''}`}>{quietLine}</p>
          </div>
        </div>

        <div className="sx-item-actions">
          <Slot
            name="extensions.row.actions"
            props={{ record: item.record, isBroken }}
            className="sx-ext-row-slot"
          />

          {isBroken ? (
            <button
              type="button"
              className="sx-item-action-btn sx-pressable"
              data-testid={`extension-repair-${item.id}`}
              onClick={() => handleRepair(item)}
            >
              Repair
            </button>
          ) : (
            <button
              type="button"
              className="sx-item-action-btn sx-pressable"
              data-testid={`extension-toggle-${item.id}`}
              onClick={() => handleToggle(item)}
            >
              {isEnabled ? 'Turn off' : 'Turn on'}
            </button>
          )}

          <button
            type="button"
            className="sx-item-action-quiet sx-pressable"
            data-testid={`extension-remove-${item.id}`}
            onClick={() => setPendingRemove(item)}
          >
            Remove
          </button>
        </div>
      </li>
    )
  }

  return (
    <section className="sx-set-page" data-testid="page-extensions">
      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Extensions</h1>
        {items.length > 0 && (
          <span className="sx-set-count sx-set-num" data-testid="extensions-count">
            {formatCountWithUnit(items.length, items.length, false, 'extension', 'extensions')}
          </span>
        )}
      </header>

      {items.length === 0 ? (
        <SettingsStateBlock
          art="empty"
          title="Nothing added yet"
          subtitle="Courses and tools you add on this device show up here."
          primaryLabel="Add a course"
          onPrimary={() => onNavigate('/add')}
          testId="extensions-state-empty"
        />
      ) : showGroupHeadings ? (
        <>
          <section className="sx-set-section" aria-labelledby="ext-courses-heading">
            <h2 id="ext-courses-heading" className="sx-set-section-title">
              Courses
            </h2>
            <ul className="sx-item-list" role="list" aria-label="Installed courses">
              {courses.map(renderRow)}
            </ul>
          </section>

          <section className="sx-set-section" aria-labelledby="ext-tools-heading">
            <h2 id="ext-tools-heading" className="sx-set-section-title">
              Tools
            </h2>
            <ul className="sx-item-list" role="list" aria-label="Installed tools">
              {tools.map(renderRow)}
            </ul>
          </section>
        </>
      ) : (
        <ul className="sx-item-list" role="list" aria-label="Installed extensions">
          {items.map(renderRow)}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title={pendingRemove ? `Remove ${pendingRemove.name}?` : ''}
        body={removeBody}
        confirmLabel="Remove"
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemove(null)}
        testId="extension-remove-dialog"
      />
    </section>
  )
}
