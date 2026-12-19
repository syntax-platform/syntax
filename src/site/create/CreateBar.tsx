import { useEffect, useRef, useState } from 'react'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AiActivityButton } from '../ai/AiActivityButton'
import { AI_CHOICES } from './ai'
import { openCreate, useCreateSheet } from './createSheetState'
import { readCreateReturn } from './returnPath'
import { useOpenSweep, type SweepParts } from './openSweep'
import { markTeased, teasedThisVisit } from './tease'
import './create.css'

/** How long a tap's own movement runs before the pop-up rises over it. */
const TAP_LEAD_MS = 420
/** Once a visit the button shows its AIs by itself after a short while, for TEASE_HOLD_MS, with its ring. */
const TEASE_AFTER_MS = 9_000
const TEASE_HOLD_MS = 2_200

/**
 * The way into Create from the top bar. It never changes size. At rest it says "Create". Pointed at, or reached by
 * keyboard, a rainbow streak glints across and the three AIs it works with are there behind it; they stay while the
 * pointer does. Pointed away, the streak comes back from the right and "Create" is there behind it (openSweep.ts).
 * Once a visit it does that by itself, with a soft rainbow ring. A tap on a tablet, where nothing can hover, plays the
 * streak and the ring, and then the pop-up rises. On a phone the way in is the menu's first key instead
 * (CreateMenuKey).
 */
export function CreateOpenButton() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tapped, setTapped] = useState(false)
  const [teasing, setTeasing] = useState(false)
  const [pointed, setPointed] = useState(false)
  const [focused, setFocused] = useState(false)
  const sheetOpen = useCreateSheet() !== null
  const still = useReducedMotion() ?? false
  const parts = useRef<SweepParts>({ ais: null, word: null, streak: null, spark: null }).current
  useOpenSweep(parts, pointed || focused || tapped || sheetOpen || teasing, still, tapped)

  useEffect(() => {
    if (!tapped) return
    const timer = window.setTimeout(() => {
      setTapped(false)
      openCreate('top-bar')
    }, TAP_LEAD_MS)
    return () => window.clearTimeout(timer)
  }, [tapped])

  // Never with reduced motion, and not while the page or this button is out of sight. A person already on it has seen it,
  // so that counts as the visit's one time.
  useEffect(() => {
    if (still || teasedThisVisit()) return
    let timer = window.setTimeout(function tease() {
      if (teasedThisVisit()) return
      const button = buttonRef.current
      if (!button || document.hidden || button.offsetParent === null) {
        timer = window.setTimeout(tease, TEASE_AFTER_MS)
        return
      }
      markTeased()
      if (button.matches(':hover, :focus-visible, [data-on]')) return
      setTeasing(true)
      timer = window.setTimeout(() => setTeasing(false), TEASE_HOLD_MS)
    }, TEASE_AFTER_MS)
    return () => {
      window.clearTimeout(timer)
      setTeasing(false)
    }
  }, [still])

  return (
    <button
      ref={buttonRef}
      type="button"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      data-on={tapped || sheetOpen || undefined}
      data-tease={teasing || undefined}
      aria-label="Create a course with your AI"
      onPointerEnter={event => event.pointerType === 'mouse' && setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={event => setFocused(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      onClick={() => {
        if (!still && window.matchMedia?.('(hover: none)').matches) setTapped(true)
        else openCreate('top-bar')
      }}
    >
      <span className="sx-create-open-glow" aria-hidden="true" />
      <span className="sx-create-open-inside" aria-hidden="true">
        <span className="sx-create-open-pane" ref={element => void (parts.word = element)}>
          <span className="sx-create-open-word">Create</span>
        </span>
        <span className="sx-create-open-pane is-ais" ref={element => void (parts.ais = element)}>
          <span className="sx-create-open-ais">
            {AI_CHOICES.map(choice => (
              <img key={choice.id} src={choice.mark} alt="" width={32} height={32} draggable={false} />
            ))}
          </span>
        </span>
        <span className="sx-create-open-streak" ref={element => void (parts.streak = element)}>
          <span className="sx-create-open-spark" ref={element => void (parts.spark = element)} />
        </span>
      </span>
    </button>
  )
}

export function CreateDeskNav({ onNavigate }: { onNavigate: (path: string) => void }) {
  const back = readCreateReturn()
  return (
    <div className="sx-create-desk-nav">
      <Button
        variant="outline"
        className="sx-back-bubble"
        aria-label={`Back to ${back.label}`}
        data-testid="create-back"
        onClick={() => onNavigate(back.path)}
      >
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        <span className="sx-back-bubble-label">{back.label}</span>
      </Button>
    </div>
  )
}

export function CreatePhoneBar({
  route,
  onNavigate,
  menu,
}: {
  route: RouteState
  onNavigate: (path: string) => void
  menu?: SiteMenuModel
}) {
  const back = readCreateReturn()
  return (
    <div className="sx-phone-header-shell" data-testid="phone-top-bar">
      <header className="sx-phone-top-bar">
        <IconButton className="sx-phone-back-btn" aria-label={`Back to ${back.label}`} onClick={() => onNavigate(back.path)}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        </IconButton>
        <span className="sx-phone-top-title">
          Syntax <span className="sx-create-trail sx-mark-rainbow">Create</span>
        </span>
        {menu && <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />}
        <AiActivityButton onNavigate={onNavigate} placement="phone" />
      </header>
    </div>
  )
}
