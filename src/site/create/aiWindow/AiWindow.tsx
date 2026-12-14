import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Check, ExternalLink } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import { EMPTY_ANSWER, renderPage } from '../../course/pages'
import type { PageContext } from '../../course/pageTypes'
import { Key } from '../../ui/key'
import './aiWindow.css'

/*
 * The AI window: a small window inside the AI's own chat that shows a Syntax course being made,
 * page by page, while the AI works. It never covers the chat. When the course is checked, one
 * Publish button puts it in the person's Library. It only draws what it is handed, so the same
 * window works in the dev page, and later inside the AI's site (plan/blueprints/ai-window.md).
 */

export type AiWindowPhase = 'making' | 'checking' | 'ready' | 'publishing' | 'published' | 'problem'

export interface AiWindowPage {
  id: string
  lessonName: string
  page: PageDoc
}

export interface AiWindowCheck {
  id: string
  label: string
  done: boolean
}

export interface AiWindowJob {
  courseName: string
  phase: AiWindowPhase
  pages: readonly AiWindowPage[]
  /** How many pages the AI said it will make; unknown while it plans. */
  plannedPages?: number
  checks: readonly AiWindowCheck[]
  /** Plain words for what went wrong, shown when the phase is "problem". */
  problem?: string
}

export interface AiWindowProps {
  job: AiWindowJob
  onPublish: () => void
  onOpen: () => void
}

const PREVIEW: PageContext = { answer: EMPTY_ANSWER, setAnswer() {} }
/** Pages are drawn at the lesson's own width, then shrunk to fit. */
const PAGE_WIDTH = 640

function statusLine(job: AiWindowJob): string {
  const count = job.pages.length
  switch (job.phase) {
    case 'making':
      return job.plannedPages ? `Making Page ${Math.min(count + 1, job.plannedPages)} of ${job.plannedPages}` : 'Planning the Course'
    case 'checking':
      return 'Checking Every Page'
    case 'ready':
      return `${count} ${count === 1 ? 'Page' : 'Pages'}, Ready to Publish`
    case 'publishing':
      return 'Publishing'
    case 'published':
      return 'Published to Your Library'
    case 'problem':
      return 'Something Needs a Fix'
  }
}

/** One page, drawn full size and shrunk to the stage, measured so every browser agrees. */
function ShrunkPage({ page }: { page: PageDoc }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 1, height: 0 })

  useLayoutEffect(() => {
    const box = boxRef.current
    const inner = innerRef.current
    if (!box || !inner) return
    const measure = () => {
      const scale = Math.min(1, box.clientWidth / PAGE_WIDTH)
      setFit({ scale, height: inner.scrollHeight * scale })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [page])

  return (
    <div ref={boxRef} className="sx-aiw-page-box" style={{ height: fit.height || undefined }}>
      <div
        ref={innerRef}
        className="sx-aiw-page"
        style={{ width: PAGE_WIDTH, transform: `scale(${fit.scale})` }}
        inert
        aria-hidden="true"
      >
        {renderPage(page, PREVIEW)}
      </div>
    </div>
  )
}

export function AiWindow({ job, onPublish, onOpen }: AiWindowProps) {
  const still = useReducedMotion() ?? false
  const [picked, setPicked] = useState<string | null>(null)
  const stripRef = useRef<HTMLOListElement>(null)
  const making = job.phase === 'making'
  const newest = job.pages[job.pages.length - 1]
  const shown = job.pages.find(p => p.id === picked) ?? newest
  const following = !picked || picked === newest?.id

  // The strip keeps the newest page in sight while the AI works, unless the person picked one.
  useEffect(() => {
    if (!following || !newest) return
    const chip = stripRef.current?.querySelector<HTMLElement>(`[data-page-id="${CSS.escape(newest.id)}"]`)
    chip?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [newest, following, still])

  const slots = Math.max(job.plannedPages ?? 0, job.pages.length)
  const waiting = making ? Math.max(0, slots - job.pages.length) : 0

  return (
    <section className="sx-aiw" aria-label={`Syntax, ${job.courseName}`} data-phase={job.phase} data-testid="ai-window">
      <header className="sx-aiw-head">
        <span className="sx-aiw-mark" aria-hidden="true">
          ;
        </span>
        <div className="sx-aiw-titles">
          <h2 className="sx-aiw-name">{job.courseName}</h2>
          <p className="sx-aiw-status" role="status" aria-live="polite">
            {(making || job.phase === 'checking' || job.phase === 'publishing') && <span className="sx-aiw-dot" aria-hidden="true" />}
            {statusLine(job)}
          </p>
        </div>
        {job.phase === 'published' ? (
          <Key tone="quiet" size="small" width="words" onClick={onOpen} data-testid="ai-window-open">
            <span>Open in Syntax</span>
            <ExternalLink aria-hidden="true" />
          </Key>
        ) : (
          <Key
            tone="ink"
            size="small"
            width="words"
            waiting={job.phase !== 'ready'}
            onClick={() => {
              if (job.phase === 'ready') onPublish()
            }}
            data-testid="ai-window-publish"
          >
            Publish
          </Key>
        )}
      </header>

      <div className="sx-aiw-stage">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown ? (
            <m.div
              key={shown.id}
              className="sx-aiw-stage-page"
              initial={{ opacity: 0, y: still ? 0 : 14, scale: still ? 1 : 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: still ? 0 : -10 }}
              transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <p className="sx-aiw-lesson">{shown.lessonName}</p>
              <ShrunkPage page={shown.page} />
            </m.div>
          ) : (
            <m.div key="first" className="sx-aiw-first" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="sx-aiw-shimmer" />
              <span className="sx-aiw-shimmer is-short" />
              <span className="sx-aiw-shimmer" />
            </m.div>
          )}
        </AnimatePresence>
        {(job.phase === 'checking' || job.phase === 'problem') && (
          <ul className="sx-aiw-checks" role="list" aria-label="Checks">
            {job.checks.map(check => (
              <li key={check.id} className={check.done ? 'is-done' : undefined}>
                <span className="sx-aiw-check-box" aria-hidden="true">{check.done && <Check size={12} strokeWidth={3} />}</span>
                {check.label}
              </li>
            ))}
          </ul>
        )}
        {job.phase === 'problem' && job.problem && <p className="sx-aiw-problem" role="alert">{job.problem}</p>}
      </div>

      <ol className="sx-aiw-strip" ref={stripRef} aria-label="Pages">
        {job.pages.map((p, i) => {
          const on = p.id === shown?.id
          return (
            <m.li
              key={p.id}
              layout={!still}
              initial={{ opacity: 0, scale: still ? 1 : 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            >
              <button
                type="button"
                className={`sx-aiw-chip${on ? ' is-on' : ''}`}
                aria-pressed={on}
                aria-label={`Page ${i + 1}, ${p.lessonName}`}
                data-page-id={p.id}
                onClick={() => setPicked(p.id === newest?.id ? null : p.id)}
              >
                <span className="sx-aiw-chip-face">{i + 1}</span>
              </button>
            </m.li>
          )
        })}
        {Array.from({ length: waiting }, (_, i) => (
          <li key={`wait-${i}`} aria-hidden="true">
            <span className={`sx-aiw-chip is-waiting${i === 0 ? ' is-next' : ''}`}>
              <span className="sx-aiw-chip-face">{job.pages.length + i + 1}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
