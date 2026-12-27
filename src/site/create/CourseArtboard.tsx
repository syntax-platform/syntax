// One page as a board on Create's canvas: playable, and its words changed in place.
import { useEffect, useMemo, useState } from 'react'
import { Check, Pencil, RotateCcw } from 'lucide-react'
import type { CourseWindowPage } from '@syntax-platform/course/actions'
import { EMPTY_ANSWER, renderPage, type PageAnswer, type PageContext } from '../course/pages'
import { siteLessonTypes } from '../course/lessonTypes'
import { PageWordsEditor, type PageInputMap } from './PageWordsEditor'
import { lessonTypeName } from './pagePreview'
import { Key } from '../ui/key'

export const ARTBOARD_W = 460

/** What a person changed on a page, not saved yet. */
export interface PageDraftOverride {
  lessonName?: string
  input?: PageInputMap
}

export interface CourseArtboardProps {
  item: CourseWindowPage
  pageNumber: number
  isSelected: boolean
  isSolved: boolean
  override?: PageDraftOverride
  onSaveOverride: (next: PageDraftOverride) => void
  onSolved: () => void
  onFocusBoard: () => void
}

/** True when the press is on something of the page's own that uses the pointer. */
function ownsPointer(target: Element, board: Element): boolean {
  for (let node: Element | null = target; node && node !== board; node = node.parentElement) {
    if (node.matches('button, input, textarea, select, a[href], [role="slider"], [contenteditable="true"]')) return true
    if (getComputedStyle(node).touchAction === 'none') return true
  }
  return false
}

export function CourseArtboard({
  item,
  pageNumber,
  isSelected,
  isSolved,
  override,
  onSaveOverride,
  onSolved,
  onFocusBoard,
}: CourseArtboardProps) {
  // The input read as the player reads it, so a saved page with a field left to its default
  // (a plot with no points) draws, and one the kind cannot read shows a message, never a crash.
  const { effectivePage, readable } = useMemo(() => {
    const page = override?.input ? { ...item.page, input: override.input } : item.page
    const parsed = siteLessonTypes.get(page.kind)?.input.safeParse(page.input)
    return parsed?.success ? { effectivePage: { ...page, input: parsed.data }, readable: true } : { effectivePage: page, readable: false }
  }, [item.page, override?.input])
  const effectiveLessonName = override?.lessonName ?? item.lessonName
  const lessonType = siteLessonTypes.get(effectivePage.kind)
  const question = readable ? lessonType?.question : undefined
  const isGraded = Boolean(question && (question.graded ? question.graded(effectivePage.input) : true))

  const [answer, setAnswer] = useState<PageAnswer>(() =>
    question ? { value: question.begin(effectivePage.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER,
  )
  const [tried, setTried] = useState<unknown[]>([])
  const [feedback, setFeedback] = useState<{ outcome: 'right' | 'wrong'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [draftInput, setDraftInput] = useState<PageInputMap>(() => (effectivePage.input ?? {}) as PageInputMap)
  const [draftLessonName, setDraftLessonName] = useState(effectiveLessonName)

  const pageId = item.page.id
  const pageInputKey = JSON.stringify(effectivePage.input ?? null)
  useEffect(() => {
    setAnswer(question ? { value: question.begin(effectivePage.input), evaluation: 'unsubmitted' } : EMPTY_ANSWER)
    setTried([])
    setFeedback(null)
    setEditing(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, pageInputKey])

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
    isGraded && question && answer.evaluation === 'unsubmitted' && question.canCheck(effectivePage.input, answer.value),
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

  return (
    <div
      className="sx-paper-board-wrap"
      onPointerDown={e => {
        // The page's own controls (buttons, fields, sliders, tiles to drag) keep the pointer;
        // anywhere else on the page a drag pans the canvas, and a tap still selects the page.
        if (ownsPointer(e.target as Element, e.currentTarget)) e.stopPropagation()
      }}
      onClick={onFocusBoard}
      data-testid={`aiw-page-${item.page.id}`}
    >
      <div className="sx-paper-board-meta">
        <span className="sx-paper-board-title">
          <span className="sx-paper-board-num">{String(pageNumber).padStart(2, '0')}</span>
          <span>{effectiveLessonName}</span>
          <span className="sx-paper-board-kind">· {lessonTypeName(effectivePage.kind)}</span>
          {isSolved && (
            <span className="sx-paper-solved-chip" aria-label="Solved">
              <Check size={10} strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </span>
        {!editing && (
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
        className={`sx-paper-board${isSelected ? ' is-selected' : ''}`}
        data-page-kind={effectivePage.kind}
      >
        {isSelected && !editing && (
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
            data-scrolls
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
            <div className="sx-paper-live-page">
              {readable ? (
                renderPage(effectivePage, context)
              ) : (
                <p className="sx-paper-unreadable">This page cannot be shown. Ask your AI to fix it, or press Edit.</p>
              )}
            </div>

            {isGraded && (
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
    </div>
  )
}
