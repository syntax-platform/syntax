// The card's Publish pop-up: the person lets their AI publish this course, once (blueprint mcp.md,
// publishing the owner's way). Allow is the only way an AI may publish; the AI then writes the
// description, subject, cover and shown name, and publishes. The person can take it back.
import { AlertCircle, Check } from 'lucide-react'
import type { CourseJobSnapshot } from '@syntax-platform/course/actions'
import { kindName } from '../pagePreview'
import { Key } from '../../ui/key'
import { Sheet } from '../../ui/sheet'
import type { PageDraftOverride } from './cardHelpers'
import type { CardPage } from './mcpBridge'

export interface PublishSheetProps {
  open: boolean
  courseName: string
  snapshot: CourseJobSnapshot
  pages: readonly CardPage[]
  overrides: Record<string, PageDraftOverride>
  solvedIds: Record<string, true>
  allowing: boolean
  onDismiss: () => void
  onAllow: () => void
}

export function PublishSheet({ open, courseName, snapshot, pages, overrides, solvedIds, allowing, onDismiss, onAllow }: PublishSheetProps) {
  const firstProblem = snapshot.problems?.[0]
  const ai = snapshot.aiName

  return (
    <Sheet
      open={open}
      onClose={onDismiss}
      title={`Let ${ai} Publish "${courseName}"?`}
      description={`${ai} publishes it for you. You can take it back any time.`}
      testId="ai-window-publish-sheet"
      footer={
        <div className="sx-aiw-publish-footer">
          <Key tone="quiet" size="small" width="words" onClick={onDismiss}>
            Not Now
          </Key>
          <Key tone="ink" size="small" width="words" waiting={allowing} onClick={onAllow} data-testid="ai-window-publish-allow">
            Allow
          </Key>
        </div>
      }
    >
      <div className="sx-aiw-publish-body">
        <p className="sx-aiw-publish-explain">
          {ai} writes the description, picks the subject and the cover, and chooses the name it is shown under, then publishes. You can take it back any time.
        </p>
        {firstProblem ? (
          <div className="sx-aiw-publish-check is-error">
            <AlertCircle size={15} aria-hidden="true" />
            <div className="sx-aiw-publish-check-copy">
              <strong>Last time, publishing found this</strong>
              <span>
                {[firstProblem.message, firstProblem.fix].filter(Boolean).join(' ')} {ai} fixes it before publishing.
              </span>
            </div>
          </div>
        ) : null}

        <div className="sx-aiw-publish-preview" aria-label="Pages in this course">
          {pages.map((p, idx) => (
            <div key={p.page.id} className="sx-aiw-publish-page-pill">
              <span className="sx-paper-board-num">{String(idx + 1).padStart(2, '0')}</span>
              <span className="sx-aiw-publish-page-name">{overrides[p.page.id]?.lessonName ?? p.lessonName}</span>
              <span className="sx-aiw-publish-page-kind">{kindName(p.page.kind)}</span>
              {solvedIds[p.page.id] && <Check size={11} strokeWidth={3} className="sx-paper-outline-check" aria-label="Solved" />}
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  )
}
