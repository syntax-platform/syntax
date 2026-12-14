import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Copy, ExternalLink, Sparkles, Wand2 } from 'lucide-react'
import { copyText } from '../../core/copyText'
import { logInfo, logWarn } from '../../core/log'
import { Key } from '../../ui/key'
import { AI_CHOICES, aiChoice } from '../ai'
import type { AiName } from '../contract'
import { HeldMessage } from '../HeldMessage'
import { usePrefersReducedMotion } from '../useMedia'
import { CONNECT_ROUTES, connectLink } from './routes'

export const CONNECT_TITLE = 'How to Connect Your AI'
export const CONNECT_LEAD = 'Just one extra step so your AI can help you make your own course.'

type ConnectView = 'intro' | 'choose' | AiName

const INTRO_POINTS = [
  {
    icon: Wand2,
    title: 'Make Your Own Course',
    body: 'Ask your AI about anything you want to learn, and it builds real lessons you can do.',
  },
  {
    icon: Sparkles,
    title: 'Just One Extra Step',
    body: 'Connect ChatGPT, Gemini or Claude to Syntax once. After that, you just ask in chat.',
  },
  {
    icon: BookOpen,
    title: 'Ready in Your Library',
    body: 'Every course you make opens right in Syntax on a desk or a phone.',
  },
] as const

/**
 * Create, as one panel: page 1 introduces what Syntax Create helps you do (make your own course)
 * as just one extra step; Next slides over to page 2 (choose an AI), and choosing an AI slides to
 * that AI's own steps (reusing PR #344's design). The pop-up and the Create page both show it.
 */
export function ConnectPanel({
  topic,
  heading = false,
}: {
  /** Words a door brought in, such as a Library search. */
  topic: string
  /** The Create page shows its own title. The pop-up has it in its header instead. */
  heading?: boolean
}) {
  const reduced = usePrefersReducedMotion()
  const [view, setView] = useState<ConnectView>('intro')
  const [direction, setDirection] = useState<1 | -1>(1)
  // Going back puts the keyboard on the AI the person came from.
  const last = useRef<AiName | null>(null)
  const forward = direction === 1

  const goTo = (next: ConnectView, dir: 1 | -1) => {
    setDirection(dir)
    setView(next)
  }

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
        {view === 'intro' ? (
          <m.div key="intro" className="sx-connect-intro" data-testid="create-intro" {...slide}>
            <div className="sx-connect-intro-banner">
              <div className="sx-connect-intro-marks" aria-hidden="true">
                {AI_CHOICES.map(choice => (
                  <span key={choice.id} className="sx-connect-mark">
                    <img src={choice.mark} alt="" width={24} height={24} />
                  </span>
                ))}
              </div>
              <p className="sx-connect-intro-lead">
                With just one extra step, Syntax Create lets your AI make your own interactive course.
              </p>
            </div>

            <ul className="sx-connect-intro-list">
              {INTRO_POINTS.map(({ icon: Icon, title, body }) => (
                <li key={title} className="sx-connect-intro-item">
                  <span className="sx-connect-intro-icon" aria-hidden="true">
                    <Icon size={17} strokeWidth={2} />
                  </span>
                  <span className="sx-connect-words">
                    <span className="sx-connect-step-title">{title}</span>
                    <span className="sx-connect-step-detail">{body}</span>
                  </span>
                </li>
              ))}
            </ul>

            <Key
              tone="ink"
              width="full"
              data-testid="create-intro-next"
              onClick={() => {
                logInfo('create', 'create.intro_next', 'Moved from Create overview to AI choices.')
                goTo('choose', 1)
              }}
            >
              Next
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Key>
          </m.div>
        ) : view === 'choose' ? (
          <m.div key="choose" className="sx-connect-choose" data-testid="create-choose" {...slide}>
            <div className="sx-connect-route-head">
              <Key
                tone="quiet"
                size="small"
                width="words"
                data-testid="create-choose-back"
                onClick={() => goTo('intro', -1)}
              >
                <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                Back
              </Key>
              <span className="sx-connect-route-name">Choose Your AI</span>
            </div>
            <ul className="sx-connect-ais" aria-label="Choose your AI">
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
                      goTo(choice.id, 1)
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
            </ul>
          </m.div>
        ) : (
          <m.div key={view} {...slide}>
            <Route ai={view} topic={topic.trim()} onBack={() => goTo('choose', -1)} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Route({ ai, topic, onBack }: { ai: AiName; topic: string; onBack: () => void }) {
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

  return (
    <div data-testid={`create-route-${ai}`}>
      <div className="sx-connect-route-head">
        <Key ref={back} tone="quiet" size="small" width="words" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          All AIs
        </Key>
        <span className="sx-connect-route-name">
          <span className="sx-connect-mark is-small">
            <img src={mark} alt="" width={18} height={18} />
          </span>
          {label}
        </span>
      </div>

      <ol className="sx-connect-steps">
        <Step
          n={1}
          done={copied}
          title="Copy Syntax's link"
          detail={link ? `It tells ${label} where Syntax is.` : 'It is not switched on yet. You can read the steps now.'}
        >
          <Key
            tone="quiet"
            size="small"
            width="words"
            data-testid="create-copy-link"
            disabled={!link}
            onClick={copy}
          >
            {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
            {copied ? 'Copied' : link ? 'Copy' : 'Soon'}
          </Key>
        </Step>
        {held && link && (
          <li className="sx-connect-held">
            <HeldMessage text={link} say="The browser did not copy it, so it is selected below." />
          </li>
        )}
        <Step n={2} done={opened} title={`Add it to ${label}`} detail={route.add}>
          <Key
            tone="quiet"
            size="small"
            width="words"
            href={route.openHref}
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
          </Key>
        </Step>
        <Step n={3} title="Sign in to Syntax" detail={route.signIn} />
        <Step
          n={4}
          title="Ask for a course"
          detail={topic ? route.ask.replace('say what you want to learn.', `ask for: ${topic}`) : route.ask}
        />
      </ol>

      <p className="sx-connect-rules">{route.rules}</p>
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
