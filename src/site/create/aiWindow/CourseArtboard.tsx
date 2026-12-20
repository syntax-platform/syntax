// One playable and editable Paper-style course artboard inside the MCP App card.
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { Check, Pencil, RotateCcw } from 'lucide-react'
import { EMPTY_ANSWER, renderPage, type PageAnswer, type PageContext } from '../../course/pages'
import { siteCourseKinds } from '../../course/kinds'
import { PageWordsEditor, type PageInputMap } from '../PageWordsEditor'
import { kindName } from '../pagePreview'
import { Key } from '../../ui/key'
import type { PageDraftOverride } from './cardHelpers'
import type { CardPage } from './mcpBridge'

export interface CourseArtboardProps {
  item: CardPage
  pageNumber: number
  isBuilding: boolean
  isSelected: boolean
  isProblem: boolean
  isSolved: boolean
  aiLabel: string
  editMode: boolean
  panMode: boolean
  override?: PageDraftOverride
  onSaveOverride: (next: PageDraftOverride) => void
  onSolved: () => void
  onFocusBoard: () => void
}

function safeBegin(question: { begin: (input: unknown) => unknown } | undefined, input: unknown): PageAnswer {
  if (!question) return EMPTY_ANSWER
  try {
    return { value: question.begin(input), evaluation: 'unsubmitted' }
  } catch {
    return EMPTY_ANSWER
  }
}

function safeCanCheck(
  question: { canCheck: (input: unknown, value: unknown) => boolean } | undefined,
  input: unknown,
  value: unknown,
): boolean {
  if (!question) return false
  try {
    return question.canCheck(input, value)
  } catch {
    return false
  }
}

export function CourseArtboard({
  item,
  pageNumber,
  isBuilding,
  isSelected,
  isProblem,
  isSolved,
  aiLabel,
  editMode,
  panMode,
  override,
  onSaveOverride,
  onSolved,
  onFocusBoard,
}: CourseArtboardProps) {
  const effectivePage = useMemo(
    () => (override?.input ? { ...item.page, input: override.input } : item.page),
    [item.page, override?.input],
  )
  const effectiveLessonName = override?.lessonName ?? item.lessonName
  const kindDecl = siteCourseKinds.get(effectivePage.kind)
  const question = kindDecl?.question
  const isGraded = Boolean(question && (question.graded ? question.graded(effectivePage.input) : true))

  const [answer, setAnswer] = useState<PageAnswer>(() => safeBegin(question, effectivePage.input))
  const [tried, setTried] = useState<unknown[]>([])
  const [feedback, setFeedback] = useState<{ outcome: 'right' | 'wrong'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [draftInput, setDraftInput] = useState<PageInputMap>(() => (effectivePage.input ?? {}) as PageInputMap)
  const [draftLessonName, setDraftLessonName] = useState(effectiveLessonName)

  const pageId = item.page.id
  useEffect(() => {
    const q = siteCourseKinds.get(item.page.kind)?.question
    setAnswer(safeBegin(q, item.page.input))
    setTried([])
    setFeedback(null)
    setEditing(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId])

  const context: PageContext = useMemo(
    () => ({
      answer,
      tried,
      setAnswer: next => {
        setAnswer(next)
        if (feedback && next.evaluation === 'unsubmitted') setFeedback(null)
      },
      act: call => {
        if (!question?.act) return
        const outcome = question.act(effectivePage.input, answer.value, call)
        if (outcome && 'answer' in outcome) {
          setAnswer({ value: outcome.answer, evaluation: 'unsubmitted' })
          if (feedback) setFeedback(null)
        }
      },
      showAnswer: () => {
        if (!question?.reveal) return
        const revealed = question.reveal(effectivePage.input, answer.value)
        setAnswer({ value: revealed, evaluation: 'revealed' })
        setFeedback({ outcome: 'right', text: question.why(effectivePage.input) || question.rightWords(effectivePage.input) })
      },
    }),
    [answer, tried, feedback, question, effectivePage.input],
  )

  const canCheck = Boolean(
    isGraded && question && answer.evaluation === 'unsubmitted' && safeCanCheck(question, effectivePage.input, answer.value),
  )

  const handleCheck = () => {
    if (!question || !canCheck) return
    const verdict = question.judge(effectivePage.input, answer.value)
    if (!verdict) return
    if (verdict.outcome === 'right') {
      setAnswer(prev => ({ ...prev, evaluation: 'correct' }))
      setFeedback({ outcome: 'right', text: question.why(effectivePage.input) || 'Nice work.' })
      onSolved()
    } else {
      setTried(prev => [...prev, answer.value])
      setAnswer(prev => ({ ...prev, evaluation: 'incorrect-retry' }))
      setFeedback({ outcome: 'wrong', text: verdict.note || 'Not quite. Try another answer.' })
    }
  }

  const handleReset = () => {
    if (!question) return
    setAnswer({ value: question.begin(effectivePage.input), evaluation: 'unsubmitted' })
    setTried([])
    setFeedback(null)
  }

  const beginEdit = () => {
    onFocusBoard()
    setDraftInput({ ...((effectivePage.input ?? {}) as PageInputMap) })
    setDraftLessonName(effectiveLessonName)
    setEditing(true)
  }

  const commitEdit = () => {
    setEditing(false)
    onSaveOverride({
      lessonName: draftLessonName.trim() || item.lessonName,
      input: draftInput,
    })
  }

  const stage = item.revealStage ?? 3

  return (
    <div
      className={`sx-paper-board-wrap${editMode ? ' is-edit-mode' : ''}`}
      onPointerDown={e => {
        if (!panMode) e.stopPropagation()
      }}
      onClick={() => {
        onFocusBoard()
        if (editMode && stage >= 1 && !editing) beginEdit()
      }}
      data-testid={`aiw-page-${item.page.id}`}
    >
      <div className="sx-paper-board-meta">
        <span className="sx-paper-board-title">
          <span className="sx-paper-board-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{effectiveLessonName}</span>
          <span className="sx-paper-board-kind">· {kindName(effectivePage.kind)}</span>
          {isSolved && (
            <span className="sx-paper-solved-chip" aria-label="Solved">
              <Check size={10} strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </span>
        {stage >= 1 && !editing && (
          <div className="sx-paper-board-meta-right">
            <button
              type="button"
              className="sx-paper-edit-btn"
              onClick={e => {
                e.stopPropagation()
                beginEdit()
              }}
              aria-label={`Edit page ${pageNumber}`}
              data-testid={`aiw-edit-${item.page.id}`}
            >
              <Pencil size={12} aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>
        )}
      </div>

      <div
        className={`sx-paper-board${isBuilding ? ' is-building' : ''}${isSelected && !isBuilding ? ' is-selected' : ''}${isProblem ? ' is-problem' : ''}${editMode && !editing ? ' is-edit-ready' : ''}`}
        data-reveal={stage}
        data-page-kind={effectivePage.kind}
      >
        {(isSelected || isBuilding) && !editing && (
          <>
            <span className="sx-paper-handle is-tl" aria-hidden="true" />
            <span className="sx-paper-handle is-tr" aria-hidden="true" />
            <span className="sx-paper-handle is-bl" aria-hidden="true" />
            <span className="sx-paper-handle is-br" aria-hidden="true" />
          </>
        )}

        {editing ? (
          <div
            className="sx-paper-editor-host"
            onClick={e => e.stopPropagation()}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setEditing(false)
              }
            }}
          >
            <PageWordsEditor
              page={effectivePage}
              input={draftInput}
              lessonName={draftLessonName}
              onLessonNameChange={setDraftLessonName}
              onChange={setDraftInput}
              compact
              onSave={commitEdit}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <>
            <div className="sx-paper-live-page">{renderPage(effectivePage, context)}</div>

            {isGraded && stage >= 3 && (
              <div className="sx-paper-play-bar">
                {feedback ? (
                  <div className={`sx-paper-feedback is-${feedback.outcome}`} role="status">
                    <span className="sx-paper-feedback-badge">
                      {feedback.outcome === 'right' ? (
                        <>
                          <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                          Right
                        </>
                      ) : (
                        'Try Again'
                      )}
                    </span>
                    <span className="sx-paper-feedback-text">{feedback.text}</span>
                    <button type="button" className="sx-paper-text-action" onClick={handleReset}>
                      <RotateCcw size={12} aria-hidden="true" />
                      Reset
                    </button>
                  </div>
                ) : (
                  <div className="sx-paper-play-actions">
                    <Key
                      tone="ink"
                      size="small"
                      width="words"
                      waiting={!canCheck}
                      onClick={handleCheck}
                      data-testid={`aiw-check-${item.page.id}`}
                    >
                      Check
                    </Key>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <AnimatePresence>
        {isBuilding && (
          <m.div
            key="ai-pill"
            className="sx-paper-below-pill"
            aria-hidden="true"
            initial={{ opacity: 0, y: -4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="sx-paper-ai-pill">{aiLabel}</span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
