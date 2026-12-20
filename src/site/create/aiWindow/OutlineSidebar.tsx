// Floating Paper-style course outline sidebar (GPU-composited slide, zero canvas reflow).
import type { ReactNode } from 'react'
import { m } from 'framer-motion'
import { Check, ExternalLink, PanelLeft, Pencil } from 'lucide-react'
import type { PageDraftOverride } from './cardHelpers'
import type { CardPage } from './mcpBridge'

export interface OutlineSidebarProps {
  open: boolean
  courseName: string
  renamingCourse: boolean
  courseTitleDraft: string
  pages: readonly CardPage[]
  focusedIndex: number
  activeIndex: number
  making: boolean
  connected: boolean
  aiName: string
  brandIcon: ReactNode
  overrides: Record<string, PageDraftOverride>
  solvedIds: Record<string, true>
  onBeginRename: () => void
  onChangeRename: (value: string) => void
  onCommitRename: () => void
  onClose: () => void
  onSelectPage: (index: number) => void
  onToggleAgentCard: () => void
  onOpenInCreate: () => void
}

export function OutlineSidebar({
  open,
  courseName,
  renamingCourse,
  courseTitleDraft,
  pages,
  focusedIndex,
  activeIndex,
  making,
  connected,
  aiName,
  brandIcon,
  overrides,
  solvedIds,
  onBeginRename,
  onChangeRename,
  onCommitRename,
  onClose,
  onSelectPage,
  onToggleAgentCard,
  onOpenInCreate,
}: OutlineSidebarProps) {
  return (
    <aside
      className={`sx-paper-sidebar${open ? ' is-open' : ''}`}
      aria-label="Course Outline"
      aria-hidden={!open}
      data-testid="ai-window-sidebar"
    >
      <div className="sx-paper-sidebar-head">
        {renamingCourse ? (
          <form
            className="sx-paper-rename-form"
            onSubmit={e => {
              e.preventDefault()
              onCommitRename()
            }}
          >
            <input
              type="text"
              className="sx-paper-rename-input"
              value={courseTitleDraft}
              onChange={e => onChangeRename(e.target.value)}
              onBlur={onCommitRename}
              autoFocus
              aria-label="Course Name"
            />
          </form>
        ) : (
          <button
            type="button"
            className="sx-paper-sidebar-title"
            onClick={onBeginRename}
            title="Click to rename course"
          >
            <span>{courseName}</span>
            <Pencil size={12} className="sx-paper-title-pencil" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="sx-paper-sidebar-close"
          onClick={onClose}
          aria-label="Hide Outline"
          title="Hide Outline"
        >
          <PanelLeft size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="sx-paper-sidebar-section">Pages</div>
      <ol className="sx-paper-outline-list">
        {pages.map((p, idx) => {
          const isSelected = idx === focusedIndex
          const isAiHere = making && idx === activeIndex
          return (
            <li key={p.page.id}>
              <button
                type="button"
                className={`sx-paper-outline-row${isSelected ? ' is-on' : ''}`}
                onClick={() => onSelectPage(idx)}
              >
                {isSelected && (
                  <m.span
                    layoutId="sx-paper-outline-pill"
                    className="sx-paper-outline-bg"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    aria-hidden="true"
                  />
                )}
                <span className="sx-paper-outline-num">{String(idx + 1).padStart(2, '0')}</span>
                <span className="sx-paper-outline-name">{overrides[p.page.id]?.lessonName ?? p.lessonName}</span>
                {solvedIds[p.page.id] && (
                  <Check size={12} strokeWidth={2.75} className="sx-paper-outline-check" aria-label="Solved" />
                )}
                {isAiHere && <span className="sx-paper-dot" aria-hidden="true" />}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="sx-paper-sidebar-foot">
        <button type="button" className="sx-paper-agent-row" onClick={onToggleAgentCard}>
          <span className="sx-paper-agent-row-icon">{brandIcon}</span>
          <span className="sx-paper-agent-row-text">
            <strong>{aiName}</strong>
            <span>{connected ? 'Connected' : 'Disconnected'}</span>
          </span>
          <span className={`sx-paper-live-dot${connected ? ' is-live' : ''}`} aria-hidden="true" />
        </button>
        <button type="button" className="sx-paper-create-link" onClick={onOpenInCreate}>
          <span>Open in Syntax Create</span>
          <ExternalLink size={13} aria-hidden="true" />
        </button>
      </div>
    </aside>
  )
}
