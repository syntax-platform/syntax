// The full-window layer that opens Syntax Canvas over Syntax (N56, part 3). Syntax stays alive
// underneath, so the back arrow returns the learner exactly where they were.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { installSiteExtension, validateExtensionPayload } from '../courses'
import { courseServerUrl, saveCourseOnServer } from '../courses/serverCourses'
import type { SiteExtensionRecord } from '../courses/types'
import { getSessionToken } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { Sema } from '../sema/Sema'
import { canvasUrl, newOpeningId, readCanvasMessage, CANVAS_PROTOCOL, type CanvasIntent, type ToCanvasMessage } from './canvasLink'
import { closeCanvas, useCanvasIntent } from './canvasState'
import './canvasLayer.css'

/** How long Canvas has to say it is ready before the layer offers to try again. */
export const CANVAS_READY_TIMEOUT_MS = 20000

type Phase = 'loading' | 'ready' | 'no-answer' | 'not-set-up'

function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** After the Library copy is kept, put the same course on the account when that is possible. */
async function tellWhereCanvasCourseLives(record: SiteExtensionRecord, name: string) {
  if (!courseServerUrl()) {
    logInfo('canvas', 'canvas.course_device_only', `${name} is on this device. This version of Syntax cannot keep it on the account.`, { id: record.id })
    notify(`${name} is in your Library on this device. This version of Syntax cannot keep it on your account.`, { tone: 'success', source: 'canvas' })
    return
  }
  if (!(await getSessionToken())) {
    logInfo('canvas', 'canvas.course_signed_out', `${name} is on this device. Sign in to keep it on the account.`, { id: record.id })
    notify(`${name} is in your Library on this device. Sign in to keep it on your account.`, { tone: 'success', source: 'canvas' })
    return
  }
  const saved = await saveCourseOnServer(record)
  if (saved) {
    notify(`${name} is in your Library and on your account.`, { tone: 'success', source: 'canvas' })
    return
  }
  logWarn('canvas', 'canvas.course_account_failed', `${name} is on this device. The account save did not finish.`, { id: record.id })
  notify(`${name} is in your Library on this device. Try again in a moment to keep it on your account.`, { tone: 'error', source: 'canvas' })
}

function CanvasFrame({ intent, url }: { intent: CanvasIntent; url: string | null }) {
  const [phase, setPhase] = useState<Phase>(url ? 'loading' : 'not-set-up')
  const [attempt, setAttempt] = useState(0)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const [opening] = useState(newOpeningId)
  const origin = url ? new URL(url).origin : ''

  useEffect(() => {
    backRef.current?.focus()
    logInfo('canvas', 'canvas.opened', 'Opened Syntax Canvas.', { intent: intent.kind, configured: Boolean(url) })
  }, [intent.kind, url])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeCanvas()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!url) {
      logWarn('canvas', 'canvas.not_configured', 'This build has no Syntax Canvas address (VITE_SYNTAX_CANVAS_URL).')
      return
    }
    setPhase('loading')
    const send = (message: ToCanvasMessage) => frameRef.current?.contentWindow?.postMessage(message, origin)
    const timer = window.setTimeout(() => {
      setPhase(current => {
        if (current !== 'loading') return current
        logWarn('canvas', 'canvas.no_answer', `Syntax Canvas did not say it was ready within ${CANVAS_READY_TIMEOUT_MS / 1000} seconds.`, { url })
        return 'no-answer'
      })
    }, CANVAS_READY_TIMEOUT_MS)

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return
      const read = readCanvasMessage(event, origin)
      if (!read.ok) {
        logWarn('canvas', 'canvas.message_ignored', `Ignored a message ${read.reason}.`)
        return
      }
      const message = read.message
      if (message.type === 'canvas.ready') {
        window.clearTimeout(timer)
        setPhase('ready')
        send({ type: 'syntax.hello', protocol: CANVAS_PROTOCOL, theme: currentTheme(), intent, opening })
        logInfo('canvas', 'canvas.ready', 'Syntax Canvas is ready.')
      } else if (message.type === 'canvas.back') {
        closeCanvas()
      } else {
        const parsed = validateExtensionPayload({ ...message.course, kind: 'course' })
        if (!parsed.ok) {
          logWarn('canvas', 'canvas.course_refused', 'A course from Syntax Canvas did not pass the check.', { errors: parsed.errors })
          notify("That course didn't save to your Library. Open it in Syntax Canvas to see what to fix", { tone: 'error' })
          return
        }
        const { draft } = parsed
        const installed = installSiteExtension({
          id: draft.id,
          kind: 'course',
          name: draft.name,
          subject: draft.subject,
          author: draft.author,
          quietLine: draft.quietLine,
          cover: draft.cover,
          lessons: draft.lessons,
          doc: draft.doc,
          source: 'device',
          isSample: false,
        })
        if (!installed.ok) {
          logWarn('canvas', 'canvas.course_not_added', `Could not add ${draft.name}.`, { error: installed.error })
          notify(`${draft.name} didn't save to your Library. Try again`, { tone: 'error' })
          return
        }
        logInfo('canvas', 'canvas.course_saved', `Saved ${draft.name} from Syntax Canvas.`, { id: draft.id })
        void tellWhereCanvasCourseLives(installed.record, draft.name)
      }
    }
    window.addEventListener('message', onMessage)

    const root = document.documentElement
    const observer = new MutationObserver(() => send({ type: 'theme.changed', theme: currentTheme() }))
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      observer.disconnect()
    }
  }, [url, origin, intent, opening, attempt])

  return (
    <>
      <header className="sx-canvas-bar">
        <button
          ref={backRef}
          type="button"
          className="sx-canvas-back sx-pressable"
          aria-label="Back to Syntax"
          data-testid="canvas-back"
          onClick={() => closeCanvas()}
        >
          <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="sx-canvas-title">Syntax Canvas</span>
      </header>
      <div className="sx-canvas-body">
        {url && phase !== 'no-answer' ? (
          <iframe
            key={attempt}
            ref={frameRef}
            className="sx-canvas-frame"
            src={url}
            title="Syntax Canvas"
            data-testid="canvas-frame"
            data-phase={phase}
            allow="clipboard-read; clipboard-write"
          />
        ) : null}
        {phase !== 'ready' ? (
          <div className="sx-canvas-cover" role="status" data-testid="canvas-cover" data-phase={phase}>
            <Sema size={56} state={phase === 'loading' ? 'thinking' : 'idle'} interactive={false} decorative={true} />
            {phase === 'loading' ? (
              <p className="sx-canvas-cover-title">Loading Syntax Canvas</p>
            ) : phase === 'not-set-up' ? (
              <>
                <p className="sx-canvas-cover-title">Syntax Canvas isn't set up here yet</p>
                <p className="sx-canvas-cover-line">This version of Syntax has no address for Syntax Canvas.</p>
              </>
            ) : (
              <>
                <p className="sx-canvas-cover-title">Syntax Canvas didn't answer</p>
                <p className="sx-canvas-cover-line">It may still be starting, or it may be offline.</p>
                <button
                  type="button"
                  className="sx-canvas-retry sx-pressable"
                  data-testid="canvas-retry"
                  onClick={() => setAttempt(value => value + 1)}
                >
                  Try Again
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </>
  )
}

export function CanvasLayer() {
  const intent = useCanvasIntent()
  const reducedMotion = useReducedMotion()
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (intent) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      return
    }
    returnFocus.current?.focus()
    returnFocus.current = null
  }, [intent])

  return (
    <AnimatePresence>
      {intent ? (
        <m.div
          key="canvas"
          className="sx-canvas-layer"
          role="dialog"
          aria-modal="true"
          aria-label="Syntax Canvas"
          data-testid="canvas-layer"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <CanvasFrame intent={intent} url={canvasUrl()} />
        </m.div>
      ) : null}
    </AnimatePresence>
  )
}
