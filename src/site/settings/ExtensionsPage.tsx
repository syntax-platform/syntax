import { useMemo, useState } from 'react'
import { Wrench } from 'lucide-react'
import { useAccount } from '../account'
import {
  removeSiteExtension,
  setSiteExtensionEnabled,
  useSiteCourses,
  type SiteExtensionRecord,
} from '../courses'
import { CourseCover } from '../components/CourseCover'
import { logInfo } from '../core/log'
import { Slot } from '../slots/Part'
import { CountMark } from '../ui/countMark'
import {
  buildExtensionItems,
  readExtensionsPreviewMode,
  repairExtensionRecord,
  type ExtensionItemView,
} from './extensionsData'
import { ConfirmDialog } from '../ui/dialog'
import { SettingsStateBlock } from './SettingsStates'
import { formatCountWithUnit } from './settingsModel'
import './settings.css'

export interface ExtensionsPageProps {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  recordsOverride?: SiteExtensionRecord[]
  brokenReasonById?: Record<string, string>
}

export function ExtensionsPage({
  onNavigate,
  onNotice,
  recordsOverride,
  brokenReasonById,
}: ExtensionsPageProps) {
  const { extensions: liveRecords } = useSiteCourses()
  const account = useAccount()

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
      map[records[0].id] = 'Stopped working on this device.'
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
    setSiteExtensionEnabled(item.id, nextEnabled)
    logInfo(
      'extensions',
      nextEnabled ? 'extensions.turned_on' : 'extensions.turned_off',
      `${item.name} turned ${nextEnabled ? 'on' : 'off'}.`,
      { kind: item.kind },
      { id: item.id },
    )
    onNotice?.(nextEnabled ? `${item.name} is on` : `${item.name} is off`)
  }

  const handleRepair = (item: ExtensionItemView) => {
    repairExtensionRecord(item)
    setRepairedOverrideIds(prev => {
      const next = new Set(prev)
      next.add(item.id)
      return next
    })
    logInfo(
      'extensions',
      'extensions.repaired',
      `Repaired ${item.name}.`,
      { kind: item.kind },
      { id: item.id },
    )
    onNotice?.(`${item.name} repaired`)
  }

  const handleConfirmRemove = () => {
    if (!pendingRemove) return
    const target = pendingRemove
    setPendingRemove(null)
    const removed = removeSiteExtension(target.id)
    if (removed) {
      logInfo(
        'extensions',
        'extensions.removed',
        `Removed ${target.name}.`,
        { kind: target.kind },
        { id: target.id },
      )
      onNotice?.(`${target.name} removed`)
    }
  }

  const removeBody = useMemo(() => {
    if (!pendingRemove) return ''
    if (pendingRemove.kind === 'course') {
      return account
        ? 'This takes the course out of your library. Your progress stays saved unless you delete it in Profile. You can add it again later.'
        : 'Removing keeps your progress. You can add it again later.'
    }
    return account
      ? 'This takes the tool out of your library. You can add it again later.'
      : 'Removing takes this tool off this device. You can add it again later.'
  }, [pendingRemove, account])

  const renderRow = (item: ExtensionItemView) => {
    const isBroken = Boolean(item.brokenReason)
    const isEnabled = item.record.enabled
    const quietLine = isBroken
      ? item.brokenReason!
      : `${item.kindLabel}, ${item.authorLabel}`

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
                <Wrench size={20} strokeWidth={1.8} />
              </div>
            )}
          </div>

          <div className="sx-item-text">
            <div className="sx-item-title-line">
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
              {!isEnabled && !isBroken && (
                <span
                  className="sx-ext-off-label"
                  data-testid={`extension-off-label-${item.id}`}
                >
                  Off
                </span>
              )}
            </div>
            <p className={`sx-item-meta${isBroken ? ' is-broken' : ''}`}>{quietLine}</p>
          </div>
        </div>

        <div className="sx-item-actions">
          <Slot
            id="extensions.row.actions@1"
            model={{ record: item.record, isBroken }}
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
              role="switch"
              aria-checked={isEnabled}
              aria-label={`${item.name} ${isEnabled ? 'on' : 'off'}`}
              className="sx-ext-switch sx-pressable"
              data-testid={`extension-toggle-${item.id}`}
              onClick={() => handleToggle(item)}
            >
              <span className="sx-ext-switch-track" aria-hidden="true">
                <span className="sx-ext-switch-thumb" />
              </span>
            </button>
          )}

          <button
            type="button"
            className="sx-item-action-quiet sx-pressable"
            data-testid={`extension-remove-${item.id}`}
            onClick={() => setPendingRemove(item)}
          >
            {account ? 'Remove from Account' : 'Remove'}
          </button>
        </div>
      </li>
    )
  }

  return (
    <section className="sx-set-page" data-testid="page-extensions">
      <header className="sx-set-title-row">
        <h1 className="sx-set-title">Courses and Tools</h1>
        {items.length > 0 && (
          <CountMark data-testid="extensions-count">
            {formatCountWithUnit(items.length, items.length, false, 'in the Library', 'in the Library')}
          </CountMark>
        )}
      </header>

      {items.length === 0 ? (
        <SettingsStateBlock
          art="empty"
          title="Nothing Added Yet"
          subtitle="Courses and tools you add live in your Library."
          primaryLabel="Add a Course"
          onPrimary={() => onNavigate('/add')}
          testId="extensions-state-empty"
        />
      ) : showGroupHeadings ? (
        <>
          <section className="sx-set-section" aria-labelledby="ext-courses-heading">
            <div className="sx-set-section-head">
              <h2 id="ext-courses-heading" className="sx-set-section-title">
                Courses
              </h2>
              <CountMark>{courses.length}</CountMark>
            </div>
            <ul className="sx-item-list" role="list" aria-label="Courses in your Library">
              {courses.map(renderRow)}
            </ul>
          </section>

          <section className="sx-set-section" aria-labelledby="ext-tools-heading">
            <div className="sx-set-section-head">
              <h2 id="ext-tools-heading" className="sx-set-section-title">
                Tools
              </h2>
              <CountMark>{tools.length}</CountMark>
            </div>
            <ul className="sx-item-list" role="list" aria-label="Tools in your Library">
              {tools.map(renderRow)}
            </ul>
          </section>
        </>
      ) : (
        <ul className="sx-item-list" role="list" aria-label="Courses and tools on this device">
          {items.map(renderRow)}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title={
          pendingRemove
            ? account
              ? `Remove ${pendingRemove.name} from this account?`
              : `Remove ${pendingRemove.name}?`
            : ''
        }
        body={removeBody}
        confirmLabel={account ? 'Remove from Account' : 'Remove'}
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemove(null)}
        testId="extension-remove-dialog"
      />
    </section>
  )
}
