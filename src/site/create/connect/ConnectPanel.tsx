import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Check, ChevronRight, Copy, ExternalLink, MoreVertical } from 'lucide-react'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { notify } from '../../notice/notify'
import { IconButton } from '../../ui/action'
import { MenuItem, MenuPanel } from '../../ui/menu'
import { AI_CHOICES, aiChoice } from '../ai'
import type { AiName } from '../contract'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { CONNECT_ROUTES, claudeConnectHref, connectLink } from './routes'

export const CONNECT_TITLE = 'How to Connect Your AI'
export const CONNECT_LEAD = 'Connect it once. Then ask it for any course.'

/**
 * Create, as one panel: choose an AI, then follow that AI's own steps to connect it to Syntax. The
 * pop-up and the Create page both show it.
 */
export function ConnectPanel({
  heading = false,
}: {
  /** The Create page shows its own title. The pop-up has it in its header instead. */
  heading?: boolean
}) {
  const reduced = usePrefersReducedMotion()
  const [ai, setAi] = useState<AiName | null>(null)
  // Going back puts the keyboard on the AI the person came from.
  const last = useRef<AiName | null>(null)
  const forward = ai !== null
  const slide = reduced
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, x: forward ? 28 : -28 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: forward ? -28 : 28 },
        transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <div className="sx-connect" data-testid="create-start">
      {heading && (
        <header className="sx-create-head">
          <h1 className="sx-create-title">{CONNECT_TITLE}</h1>
          <p className="sx-create-lead">{CONNECT_LEAD}</p>
        </header>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {ai === null ? (
          <m.ul key="choose" className="sx-connect-ais" aria-label="Choose your AI" layout="position" {...slide}>
            {AI_CHOICES.map(choice => (
              <li key={choice.id}>
                <button
                  type="button"
                  className="sx-connect-ai sx-pressable"
                  data-testid={`create-ai-${choice.id}`}
                  autoFocus={last.current === choice.id}
                  onClick={() => {
                    logInfo('create', 'create.route_opened', `Opened the ${choice.label} steps.`, { ai: choice.id })
                    last.current = choice.id
                    setAi(choice.id)
                  }}
                >
                  <span className="sx-connect-mark">
                    <img src={choice.mark} alt="" width={26} height={26} />
                  </span>
                  <span className="sx-connect-ai-text">
                    <span className="sx-connect-ai-name">{choice.label}</span>
                    <span className="sx-connect-ai-who">{CONNECT_ROUTES[choice.id].who}</span>
                  </span>
                  <ChevronRight className="sx-connect-ai-go" size={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </m.ul>
        ) : (
          <m.div key={ai} layout="position" {...slide}>
            <Route ai={ai} onBack={() => setAi(null)} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Route({ ai, onBack }: { ai: AiName; onBack: () => void }) {
  const route = CONNECT_ROUTES[ai]
  const { label, mark } = aiChoice(ai)
  const link = connectLink()
  const back = useRef<HTMLButtonElement>(null)
  const [copied, setCopied] = useState(false)
  const [opened, setOpened] = useState(false)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    back.current?.focus({ preventScroll: true })
  }, [])

  function copy() {
    if (!link) return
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

  return (
    <div data-testid={`create-route-${ai}`}>
      <div className="sx-connect-route-head">
        <button ref={back} type="button" className="sx-connect-back sx-pressable" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          All AIs
        </button>
        <span className="sx-connect-route-name">
          <span className="sx-connect-mark is-small">
            <img src={mark} alt="" width={18} height={18} />
          </span>
          {label}
          <AddressMenu ai={ai} label={label} link={link} />
        </span>
      </div>

      <ol className="sx-connect-steps">
        {isClaude ? (
          <>
            <Step
              n={1}
              done={opened}
              title="Add Syntax to Claude"
              detail={link ? route.add : 'It is not switched on yet. You can read the steps now.'}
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
            <Step n={3} title="Ask for a course" detail={route.ask} />
          </>
        ) : (
          <>
            <Step
              n={1}
              done={copied}
              title="Copy Syntax's link"
              detail={link ? `It tells ${label} where Syntax is.` : 'It is not switched on yet. You can read the steps now.'}
            >
              <button
                type="button"
                className="sx-connect-action sx-pressable"
                data-testid="create-copy-link"
                disabled={!link}
                onClick={copy}
              >
                {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
                {copied ? 'Copied' : link ? 'Copy' : 'Soon'}
              </button>
            </Step>
            {held && link && (
              <li className="sx-connect-held">
                <div className="sx-create-held" role="status">
                  <p>The browser did not copy it, so it is selected below.</p>
                  <input
                    type="text"
                    readOnly
                    value={link}
                    aria-label="Syntax link to copy"
                    onFocus={event => event.currentTarget.select()}
                  />
                </div>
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
            <Step n={4} title="Ask for a course" detail={route.ask} />
          </>
        )}
      </ol>

      {isClaude && (
        <div className="sx-connect-manual">
          <button
            type="button"
            className="sx-connect-back sx-pressable"
            data-testid="create-copy-link"
            disabled={!link}
            onClick={copy}
          >
            {copied ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
            {copied ? 'Copied' : link ? 'Or copy the address manually' : 'Address not switched on yet'}
          </button>
          {held && link && (
            <div className="sx-create-held" role="status">
              <p>The browser did not copy it, so it is selected below.</p>
              <input
                type="text"
                readOnly
                value={link}
                aria-label="Syntax link to copy"
                onFocus={event => event.currentTarget.select()}
              />
            </div>
          )}
        </div>
      )}

      <p className="sx-connect-rules">{route.rules}</p>
    </div>
  )
}

/**
 * A quiet three-dot button beside the chosen AI, for people who add Syntax by hand: one item, Copy MCP URL, so the
 * address is never shown by itself on the page (owner, 2026-12-20).
 */
function AddressMenu({ ai, label, link }: { ai: AiName; label: string; link: string | null }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  function copy() {
    setOpen(false)
    if (!link) return
    void copyText(link, 'create').then(result => {
      if (result === 'copied') {
        logInfo('create', 'create.mcp_url_copied', "Copied Syntax's MCP URL.", { ai })
        notify("Syntax's MCP URL is copied.", { tone: 'success', source: 'create' })
        return
      }
      logWarn('create', 'create.copy_refused', "The browser did not copy Syntax's MCP URL.", { ai })
      notify(`The browser did not copy it. Press Add to ${label} instead, or try again.`, { tone: 'error', source: 'create' })
    })
  }

  return (
    <span className="sx-connect-more">
      <IconButton
        ref={button}
        className="sx-connect-more-btn"
        aria-label={`More for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-testid="create-ai-more"
        onClick={() => setOpen(value => !value)}
      >
        <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
      </IconButton>
      <MenuPanel
        open={open}
        onClose={restoreFocus => {
          setOpen(false)
          if (restoreFocus) requestAnimationFrame(() => button.current?.focus())
        }}
        id={menuId}
        ariaLabel={`More for ${label}`}
        align="end"
        anchorRef={button}
        testId="create-ai-more-menu"
        className="sx-connect-more-menu"
      >
        <MenuItem
          icon={<Copy size={16} strokeWidth={2} />}
          disabled={!link}
          hint={link ? undefined : 'Not switched on yet'}
          onSelect={copy}
          testId="create-copy-mcp-url"
        >
          Copy MCP URL
        </MenuItem>
      </MenuPanel>
    </span>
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
  detail: string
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
