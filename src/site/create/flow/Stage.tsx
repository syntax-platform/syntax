import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { motion } from 'framer-motion'
import { LessonEngine, type LessonAction, type PageDoc } from '@syntax-platform/course'
import { logInfo } from '../../core/log'
import { siteLessonTypes } from '../../course/lessonTypes'
import { pageContext, renderPage } from '../../course/pages'
import { Button } from '../../ui/action'
import type { Mark, MarkKind } from '../contract'
import { MARK_LABEL, pageCaption, wordsKey, wordsLimit, type WordsKey } from './edits'
import { MarkPanel } from './MarkPanel'

/** One page opened to full size, to play it, mark it or change its words. */
export function Stage({
  spot,
  index,
  total,
  mark,
  fresh,
  reduce,
  transition,
  onBack,
  onStep,
  onMark,
  onClearMark,
  onWords,
}: {
  spot: { lessonId: string; lessonName: string; page: PageDoc }
  index: number
  total: number
  mark: Mark | undefined
  fresh: boolean
  reduce: boolean
  transition: { duration: number } | { type: 'spring'; bounce: number; duration: number }
  onBack: () => void
  onStep: (delta: number) => void
  onMark: (kind: MarkKind, note?: string) => void
  onClearMark: () => void
  onWords: (key: WordsKey, value: string) => void
}) {
  const page = spot.page
  const engine = useMemo(() => new LessonEngine([page], siteLessonTypes), [page])
  const [, redraw] = useState(0)
  const state = engine.read()
  const send = (action: LessonAction) => {
    engine.send(action)
    redraw(n => n + 1)
  }
  const [marking, setMarking] = useState(false)
  const [words, setWords] = useState<{ key: WordsKey; value: string } | null>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const label = state.button === 'Check' || state.button === 'Try Again' ? state.button : null

  useEffect(() => {
    backRef.current?.focus()
  }, [])

  useEffect(() => {
    setWords(null)
    setMarking(false)
  }, [page.id])

  // The lesson says this in its bottom bar; the opened card says it under the page.
  const result = state.phase === 'right' ? { tone: 'right', title: 'Right', body: state.why }
    : state.phase === 'reveal' ? { tone: 'hint', title: state.rightWords, body: state.why }
    : state.phase === 'hint' ? { tone: 'hint', title: 'Not quite', body: state.note || 'Have another look, then try again.' }
    : state.note ? { tone: 'hint', title: 'Not counted', body: state.note } : null

  function onPageClick(event: ReactMouseEvent) {
    const target = event.target as HTMLElement
    if (target.closest('button, a, input, textarea')) return
    const node = target.closest('.sx-page-title, .sx-page-text p, .sx-question, .sx-page-prompt')
    if (!node) return
    const hit: WordsKey = node.matches('.sx-page-title') ? 'title' : node.closest('.sx-page-text') ? 'body' : 'prompt'
    const key = wordsKey(page, hit)
    if (!key) return
    const input = page.input as Record<string, unknown>
    setWords({ key, value: typeof input[key] === 'string' ? (input[key] as string) : '' })
  }

  function pressCheck() {
    if (!label) return
    send({ type: label === 'Check' ? 'check' : 'try-again' })
    if (label === 'Check') logInfo('create', 'flow.checked', 'Checked a page.', { pageId: page.id })
  }

  return (
    <div className="sx-flow-stage" data-testid="flow-stage" role="presentation">
      <motion.div
        className="sx-flow-stage-panel"
        role="dialog"
        aria-modal="true"
        aria-label={pageCaption(page)}
        layoutId={reduce ? undefined : `flow-card-${page.id}`}
        transition={transition}
        onPointerDown={event => {
          const target = event.target as HTMLElement
          if (target.closest('button, a, input, textarea, .sx-plot, .sx-keypad, .sx-part, .sx-page-choice')) return
          swipe.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={event => {
          const start = swipe.current
          swipe.current = null
          if (!start) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return
          onStep(dx < 0 ? 1 : -1)
        }}
      >
        <div className="sx-flow-stage-bar">
          <Button variant="quiet" data-testid="flow-back" ref={backRef} onClick={onBack}>
            Back
          </Button>
          <p className="sx-flow-count">
            {spot.lessonName}
            {total > 0 ? ` · ${index + 1} of ${total}` : ''}
          </p>
          {fresh ? <span className="sx-flow-new" style={{ position: 'static' }}>New</span> : null}
          <Button variant="outline" aria-expanded={marking} onClick={() => setMarking(open => !open)}>
            {mark ? MARK_LABEL[mark.kind] : 'Mark'}
          </Button>
        </div>
        {marking ? <MarkPanel mark={mark} onPick={onMark} onClear={onClearMark} onClose={() => setMarking(false)} /> : null}
        {words ? (
          <form
            className="sx-flow-words"
            data-testid="flow-words"
            onSubmit={event => {
              event.preventDefault()
              onWords(words.key, words.value)
              setWords(null)
            }}
          >
            <p>Change the words, then save.</p>
            <textarea
              aria-label="Words"
              value={words.value}
              maxLength={wordsLimit(words.key)}
              autoFocus
              onChange={event => setWords({ ...words, value: event.target.value })}
              onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  setWords(null)
                }
              }}
            />
            <div className="sx-flow-stage-bar">
              <Button variant="primary" type="submit" data-testid="flow-words-save">
                Save
              </Button>
              <Button variant="quiet" type="button" onClick={() => setWords(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="sx-flow-stage-page" data-testid="flow-stage-page" onClick={onPageClick}>
            {renderPage(state.page ?? page, pageContext(state, send))}
          </div>
        )}
        {result ? (
          <div className="sx-flow-result" data-tone={result.tone} role="status" data-testid="flow-result">
            <p className="sx-flow-result-title">{result.title}</p>
            {result.body ? (
              <p data-testid={result.tone === 'right' ? 'page-why' : 'page-hint'}>{result.body}</p>
            ) : null}
          </div>
        ) : null}
        <div className="sx-flow-stage-foot">
          <Button variant="outline" data-testid="flow-prev" disabled={index <= 0} onClick={() => onStep(-1)}>
            Previous
          </Button>
          {label ? (
            <Button
              variant="primary"
              data-testid="flow-check"
              disabled={label === 'Check' && !state.canCheck}
              onClick={pressCheck}
            >
              {label}
            </Button>
          ) : (
            <span />
          )}
          <Button variant="outline" data-testid="flow-next" disabled={index < 0 || index >= total - 1} onClick={() => onStep(1)}>
            Next
          </Button>
        </div>
      </motion.div>
    </div>
  )
}
