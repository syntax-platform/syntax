// Human-in-the-loop Publish Confirmation Window (opened by Publish click OR by AI's `ask_to_publish`).
// AI can NEVER publish on its own (N81); only the person's press opens Syntax's Publish window.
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
  fallbackPublishUrl: string | null
  onDismiss: () => void
  onConfirm: () => void
}

export function PublishSheet({
  open,
  courseName,
  snapshot,
  pages,
  overrides,
  solvedIds,
  fallbackPublishUrl,
  onDismiss,
  onConfirm,
}: PublishSheetProps) {
  const firstProblem = snapshot.problems?.[0]

  return (
    <Sheet
      open={open}
      onClose={onDismiss}
      title="Publish Course"
      description="Opens Syntax so you can publish. Only your click makes a course live."
      testId="ai-window-publish-sheet"
      footer={
        <div className="sx-aiw-publish-footer">
          <Key tone="quiet" size="small" width="words" onClick={onDismiss}>
            Keep Editing
          </Key>
          <Key
            tone="ink"
            size="small"
            width="words"
            waiting={Boolean(firstProblem)}
            onClick={onConfirm}
            data-testid="ai-window-publish-confirm"
          >
            Publish Course
          </Key>
        </div>
      }
    >
      <div className="sx-aiw-publish-body">
        <div className="sx-aiw-publish-head">
          <div>
            <strong className="sx-aiw-publish-course">{courseName}</strong>
            <p className="sx-aiw-publish-by">
              Made by {snapshot.maker?.name ?? 'Your Account'} · with {snapshot.aiName}
            </p>
          </div>
          <span className="sx-aiw-publish-chip">
            {snapshot.courseStatus === 'published' ? 'Live in Syntax' : 'Not Published Yet'}
          </span>
        </div>

        <div className={`sx-aiw-publish-check${firstProblem ? ' is-error' : ' is-ok'}`}>
          {firstProblem ? (
            <>
              <AlertCircle size={15} aria-hidden="true" />
              <div className="sx-aiw-publish-check-copy">
                <strong>
                  {(snapshot.problems?.length ?? 1) === 1 ? 'One thing to fix' : `${snapshot.problems!.length} things to fix`} before publishing
                </strong>
                <span>{[firstProblem.message, firstProblem.fix].filter(Boolean).join(' ')}</span>
              </div>
            </>
          ) : (
            <>
              <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              <span>
                All {pages.length} {pages.length === 1 ? 'page passes' : 'pages pass'} the Syntax checker
              </span>
            </>
          )}
        </div>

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

        {fallbackPublishUrl && (
          <div className="sx-aiw-publish-fallback" role="status">
            <span>Your host blocked opening the link. Open this address in Syntax to publish:</span>
            <code>{fallbackPublishUrl}</code>
          </div>
        )}
      </div>
    </Sheet>
  )
}
