import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Check, ChevronRight, Copy, ExternalLink } from 'lucide-react'
import { useAccountState } from '../../account/accountState'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { keepArrivalRoute } from '../../welcome/returnPath'
import { CONNECT_AIS, connectPath, type ConnectAi } from '../createPlace'
import { quietFocus } from '../../ui/quietFocus'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { CONNECT_ROUTES, claudeCodeCommand, claudeConnectHref, mcpAddress } from './routes'

export const CONNECT_TITLE = 'Connect Your AI'
export const CONNECT_LEAD = 'Connect it once. Then ask it for any course.'

/**
 * Choose an AI, then follow that AI's own steps to connect it to Syntax. Which AI is part of the address. Once it has
 * connected, Create goes on by itself (useWaitForAi.ts).
 */
export function ConnectPanel({ ai, onNavigate }: { ai: ConnectAi | null; onNavigate: (path: string) => void }) {
  const reduced = usePrefersReducedMotion()
  // Going back puts the keyboard on the AI the person came from.
  const last = useRef<ConnectAi | null>(null)
  useEffect(() => {
    if (ai) last.current = ai
  }, [ai])
  const side = ai ? 28 : -28
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: side },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -side },
        transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <div className="sx-connect" data-testid="create-start">
      <AnimatePresence mode="wait" initial={false}>
        {ai === null ? (
          <m.ul key="choose" className="sx-connect-ais" aria-label="Choose your AI" {...slide}>
            {CONNECT_AIS.map(id => {
              const { label, mark, who } = CONNECT_ROUTES[id]
              return (
                <li key={id}>
                  <a
                    href={connectPath(id)}
                    className="sx-connect-ai sx-pressable"
                    data-testid={`create-ai-${id}`}
                    ref={el => { if (el && last.current === id) quietFocus(el) }}
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      event.preventDefault()
                      logInfo('create', 'create.route_opened', `Opened the ${label} steps.`, { ai: id })
                      onNavigate(connectPath(id))
                    }}
                  >
                    <span className="sx-connect-mark"><img src={mark} alt="" width={26} height={26} /></span>
                    <span className="sx-connect-ai-text">
                      <span className="sx-connect-ai-name">{label}</span>
                      <span className="sx-connect-ai-who">{who}</span>
                    </span>
                    <ChevronRight className="sx-connect-ai-go" size={18} strokeWidth={2} aria-hidden="true" />
                  </a>
                </li>
              )
            })}
          </m.ul>
        ) : (
          <m.div key={ai} {...slide}>
            <Route ai={ai} onNavigate={onNavigate} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Route({ ai, onNavigate }: { ai: ConnectAi; onNavigate: (path: string) => void }) {
  const route = CONNECT_ROUTES[ai]
  const { label, mark } = route
  const { account, settled } = useAccountState()
  const signedOut = settled && !account
  const link = mcpAddress()
  const command = ai === 'claude-code'
  const back = useRef<HTMLButtonElement>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [opened, setOpened] = useState(false)
  const [held, setHeld] = useState<string | null>(null)

  useEffect(() => {
    quietFocus(back.current)
  }, [])

  function copy(words: string) {
    void copyText(words, 'create').then(result => {
      const ok = result === 'copied'
      if (ok) logInfo('create', 'create.link_copied', "Copied Syntax's link.", { ai })
      else logWarn('create', 'create.copy_refused', "The browser did not copy Syntax's link.", { ai })
      setCopied(ok ? words : null)
      setHeld(ok ? null : words)
    })
  }
  const copyKey = (words: string) => (
    <button type="button" className="sx-connect-action sx-pressable" data-testid="create-copy-link" onClick={() => copy(words)}>
      {copied === words ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
      <span aria-live="polite">{copied === words ? 'Copied' : 'Copy'}</span>
    </button>
  )
  const open = (words: string, href: string) => (
    <a
      className="sx-connect-action sx-pressable" href={href} target="_blank" rel="noreferrer" data-testid="create-open-ai"
      onClick={() => {
        setOpened(true)
        logInfo('create', 'create.ai_opened', `Opened ${label}.`, { ai })
      }}
    >
      {words}
      <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
    </a>
  )
  const steps: { title: string; detail: ReactNode; done?: boolean; act?: ReactNode }[] = command
    ? [
        { title: 'Add Syntax', detail: <><span>{route.add}</span><code className="sx-connect-code">{claudeCodeCommand(link)}</code></>, done: copied !== null, act: copyKey(claudeCodeCommand(link)) },
        { title: 'Sign in to Syntax', detail: route.signIn },
        { title: 'Ask for a course', detail: route.ask },
      ]
    : ai === 'claude'
      ? [
          { title: 'Add Syntax to Claude', detail: route.add, done: opened, act: open('Add to Claude', claudeConnectHref(link)) },
          { title: 'Sign in to Syntax', detail: route.signIn },
          { title: 'Ask for a course', detail: route.ask },
        ]
      : [
          { title: "Copy Syntax's address", detail: <code className="sx-connect-code">{link}</code>, done: copied !== null, act: copyKey(link) },
          { title: `Add it to ${label}`, detail: route.add, done: opened, act: open('Open', route.openHref!) },
          { title: 'Sign in to Syntax', detail: route.signIn },
          { title: 'Ask for a course', detail: route.ask },
        ]

  return (
    <div data-testid={`create-route-${ai}`}>
      <div className="sx-connect-route-head">
        <button ref={back} type="button" className="sx-connect-back sx-pressable" onClick={() => onNavigate(connectPath())}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          All AIs
        </button>
        <span className="sx-connect-route-name">
          <span className="sx-connect-mark is-small"><img src={mark} alt="" width={18} height={18} /></span>
          {label}
        </span>
      </div>

      <ol className="sx-connect-steps">
        {steps.map((step, i) => (
          <li key={step.title} className="sx-connect-step" data-done={step.done || undefined}>
            <span className="sx-connect-num" aria-hidden="true">{step.done ? <Check size={14} strokeWidth={2.6} /> : i + 1}</span>
            <span className="sx-connect-words">
              <span className="sx-connect-step-title">{step.title}</span>
              <span className="sx-connect-step-detail">{step.detail}</span>
            </span>
            {step.act}
          </li>
        ))}
      </ol>

      {held && (
        <div className="sx-create-held" role="status">
          <p>The browser did not copy it. Select it here and copy it yourself.</p>
          <input type="text" readOnly value={held} aria-label="Syntax address to copy" onFocus={event => event.currentTarget.select()} />
        </div>
      )}

      {signedOut ? (
        <p className="sx-connect-wait">
          <span>Sign in here too, and this page goes on by itself.</span>
          <button
            type="button" className="sx-connect-action sx-pressable" data-testid="create-sign-in"
            onClick={() => {
              keepArrivalRoute(connectPath(ai))
              onNavigate('/')
            }}
          >
            Sign In
          </button>
        </p>
      ) : (
        <p className="sx-connect-wait" data-testid="create-waiting-for-ai">
          <span className="sx-connect-pulse" aria-hidden="true" />
          <span>Waiting for {label}. This page goes on by itself.</span>
        </p>
      )}

      <p className="sx-connect-rules">{route.rules}</p>
      {ai === 'claude' && (
        <button type="button" className="sx-connect-by-hand" data-testid="create-copy-link" onClick={() => copy(link)}>
          {copied === link ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
          <span aria-live="polite">{copied === link ? 'Copied' : 'Copy the Address Instead'}</span>
        </button>
      )}
    </div>
  )
}
