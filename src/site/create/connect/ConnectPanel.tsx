import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Check, ChevronRight, Copy, ExternalLink } from 'lucide-react'
import { copyText } from '../../core/copyText'
import { usePageEscape } from '../../core/escape'
import { logInfo, logWarn } from '../../core/log'
import { useAccountState } from '../../account/accountState'
import { keepArrivalRoute } from '../../welcome/returnPath'
import { CONNECT_AIS, connectPath, type ConnectAi } from '../createPlace'
import { goBack, type NavigateOptions } from '../../shell/place'
import { quietFocus } from '../../ui/quietFocus'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { CONNECT_ROUTES, claudeCodeCommand, claudeConnectHref, mcpAddress } from './routes'

export const CONNECT_TITLE = 'How to Connect Your AI'
export const CONNECT_LEAD = 'Connect it once. Then ask it for any course.'

/**
 * Choose an AI, then follow that AI's own steps to connect it to Syntax. Which AI is part of the address. Create's first
 * time and the Create space's Connect tab both show it, under their own title.
 */
export function ConnectPanel({ ai, back = false, notice, onNavigate }: {
  ai: ConnectAi | null
  /** There is a step before the list of AIs. */
  back?: boolean
  /** Said under the way back, so that never moves. */
  notice?: ReactNode
  onNavigate: (path: string, options?: NavigateOptions) => void
}) {
  const reduced = usePrefersReducedMotion()
  const out = useRef<HTMLButtonElement>(null)
  // Someone can come straight to one AI's steps, and then the step before is not the list.
  const listed = useRef(false)
  // Going back puts the keyboard on the AI the person came from.
  const last = useRef<ConnectAi | null>(null)
  useEffect(() => {
    if (!ai) {
      listed.current = true
      return
    }
    last.current = ai
    quietFocus(out.current)
  }, [ai])
  const forward = ai !== null
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: forward ? 24 : -24 },
        animate: { opacity: 1, x: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const } },
        exit: { opacity: 0, x: forward ? -24 : 24, pointerEvents: 'none' as const, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] as const } },
      }

  const stepBack = () => {
    const stepOut = () => onNavigate(ai ? connectPath() : '/create', { replace: true })
    if (ai && !listed.current) stepOut()
    else goBack(stepOut)
  }
  usePageEscape(ai ? stepBack : back ? stepBack : null)

  return (
    <div className="sx-connect" data-testid="create-start">
      {(ai || back) && (
        <div className="sx-connect-route-head">
          <button
            ref={out}
            type="button"
            className="sx-connect-back sx-pressable"
            data-testid="create-back"
            onClick={stepBack}
          >
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            {ai ? 'All AIs' : 'Back'}
          </button>
          {ai && (
            <span className="sx-connect-route-name">
              <span className="sx-connect-mark is-small">
                <img src={CONNECT_ROUTES[ai].mark} alt="" width={18} height={18} />
              </span>
              {CONNECT_ROUTES[ai].label}
            </span>
          )}
        </div>
      )}
      {notice}
      <div className="sx-connect-stage">
        <AnimatePresence initial={false}>
          {ai === null ? (
            <m.ul key="choose" className="sx-connect-ais sx-connect-layer" aria-label="Choose your AI" {...slide}>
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
                      <span className="sx-connect-mark">
                        <img src={mark} alt="" width={26} height={26} />
                      </span>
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
            <m.div key={ai} className="sx-connect-layer" {...slide}>
              <Route ai={ai} onNavigate={onNavigate} />
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Route({ ai, onNavigate }: { ai: ConnectAi; onNavigate: (path: string) => void }) {
  const route = CONNECT_ROUTES[ai]
  const { label } = route
  const { account, settled } = useAccountState()
  const isTerminal = ai === 'claude-code'
  const link = isTerminal ? claudeCodeCommand(mcpAddress()) : mcpAddress()
  const [copied, setCopied] = useState(false)
  const [opened, setOpened] = useState(false)
  const [held, setHeld] = useState(false)

  function copy() {
    void copyText(link, 'create').then(result => {
      const ok = result === 'copied'
      if (ok) logInfo('create', 'create.link_copied', "Copied Syntax's link.", { ai })
      else logWarn('create', 'create.copy_refused', "The browser did not copy Syntax's link.", { ai })
      setCopied(ok)
      setHeld(!ok)
    })
  }

  const isClaude = ai === 'claude'
  const openHref = isClaude ? claudeConnectHref(link) : route.openHref

  const rules = <p className="sx-connect-rules">{route.rules}</p>
  const wait = settled && !account ? (
    <span className="sx-connect-wait">
      Sign in here too, and this page goes on by itself.
      <button
        type="button"
        className="sx-connect-sign-in"
        data-testid="create-sign-in"
        onClick={() => {
          keepArrivalRoute(connectPath(ai))
          onNavigate('/')
        }}
      >
        Sign In
      </button>
    </span>
  ) : (
    <span className="sx-connect-wait" data-testid="create-waiting-for-ai">
      <i className="sx-connect-pulse" aria-hidden="true" />
      Then this page goes on by itself.
    </span>
  )

  return (
    <div data-testid={`create-route-${ai}`}>
      {route.first && rules}
      <ol className="sx-connect-steps">
        {isTerminal ? (
          <>
            <Step n={1} done={copied} title="Add Syntax to Claude Code" detail={<>{route.add}<code className="sx-connect-code">{link}</code></>}>
              <button type="button" className="sx-connect-action sx-pressable" data-testid="create-copy-link" onClick={copy}>
                {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </Step>
            {held && <li className="sx-connect-held"><Held words={link} /></li>}
            <Step n={2} title="Sign in to Syntax" detail={route.signIn} />
            <Step n={3} title="Ask for a course" detail={<>{route.ask}{wait}</>} />
          </>
        ) : isClaude ? (
          <>
            <Step
              n={1}
              done={opened}
              title="Add Syntax to Claude"
              detail={route.add}
            >
              <a
                className="sx-connect-action sx-pressable"
                href={openHref}
                target="_blank"
                rel="noreferrer"
                data-testid="create-open-ai"
                onClick={() => {
                  setOpened(true)
                  logInfo('create', 'create.ai_opened', `Opened ${label}.`, { ai })
                }}
              >
                Add to Claude
                <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
              </a>
            </Step>
            <Step n={2} title="Sign in to Syntax" detail={route.signIn} />
            <Step n={3} title="Ask for a course" detail={<>{route.ask}{wait}</>} />
          </>
        ) : (
          <>
            <Step
              n={1}
              done={copied}
              title="Copy Syntax's link"
              detail={`It tells ${label} where Syntax is.`}
            >
              <button
                type="button"
                className="sx-connect-action sx-pressable"
                data-testid="create-copy-link"
                onClick={copy}
              >
                {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </Step>
            {held && (
              <li className="sx-connect-held">
                <Held words={link} />
              </li>
            )}
            <Step n={2} done={opened} title={`Add it to ${label}`} detail={route.add}>
              <a
                className="sx-connect-action sx-pressable"
                href={openHref}
                target="_blank"
                rel="noreferrer"
                data-testid="create-open-ai"
                onClick={() => {
                  setOpened(true)
                  logInfo('create', 'create.ai_opened', `Opened ${label}.`, { ai })
                }}
              >
                Open
                <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
              </a>
            </Step>
            <Step n={3} title="Sign in to Syntax" detail={route.signIn} />
            <Step n={4} title="Ask for a course" detail={<>{route.ask}{wait}</>} />
          </>
        )}
      </ol>

      {isClaude && (
        <div className="sx-connect-manual">
          <button
            type="button"
            className="sx-connect-back sx-pressable"
            data-testid="create-copy-link"
            onClick={copy}
          >
            {copied ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
            {copied ? 'Copied' : 'Or copy the address manually'}
          </button>
          {held && (
            <Held words={link} />
          )}
        </div>
      )}

      {!route.first && rules}
    </div>
  )
}

function Held({ words }: { words: string }) {
  return (
    <div className="sx-create-held" role="status">
      <p>The browser did not copy it, so it is selected below.</p>
      <input type="text" readOnly value={words} aria-label="Syntax link to copy" onFocus={event => event.currentTarget.select()} />
    </div>
  )
}

function Step({
  n,
  title,
  detail,
  done = false,
  children,
}: {
  n: number
  title: string
  detail: ReactNode
  done?: boolean
  children?: ReactNode
}) {
  return (
    <li className="sx-connect-step" data-done={done || undefined}>
      <span className="sx-connect-num" aria-hidden="true">
        {done ? <Check size={14} strokeWidth={2.6} /> : n}
      </span>
      <span className="sx-connect-words">
        <span className="sx-connect-step-title">{title}</span>
        <span className="sx-connect-step-detail">{detail}</span>
      </span>
      {children}
    </li>
  )
}
