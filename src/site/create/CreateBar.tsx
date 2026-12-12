import { useEffect, useRef, useState, type CSSProperties } from 'react'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AI_CHOICES } from './ai'
import { openCreate, useCreateSheet } from './createSheetState'
import { readCreateReturn } from './returnPath'
import './create.css'

/**
 * Where the streak reaches each part, from 0 at the button's left to 1 at its right (create.css, --at). An AI goes as
 * the streak touches its left edge; a letter comes once the streak has passed its right edge. So an AI is always
 * gone before a letter appears where it stood.
 */
const AI_AT = [0.14, 0.36, 0.57]
/** Each letter of the word, so each can rise on its own. */
const WORD = [...'Create']
/** How long a tap's own movement runs before the pop-up rises over it. */
const TAP_LEAD_MS = 420
/** Now and then the button shows "Create" by itself: first after a short while, then rarely. */
const TEASE_FIRST_MS = 9_000
const TEASE_EVERY_MS = 35_000
const TEASE_SPREAD_MS = 20_000
const TEASE_HOLD_MS = 1_800

/**
 * The way into Create from the top bar. It never changes size. At rest it shows the three AIs it works with. Pointing
 * at it, a rainbow streak sweeps across: the AIs pop away and "Create" rises behind it, letter by letter. Now and then
 * it does that by itself, with a rainbow ring rippling out once, and goes back. A tap on a phone, where nothing can
 * hover, plays the streak and the ripple, and then the pop-up rises. The movement is all in create.css.
 */
export function CreateOpenButton() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tapped, setTapped] = useState(false)
  const [teasing, setTeasing] = useState(false)
  const sheetOpen = useCreateSheet() !== null
  const still = useReducedMotion()

  useEffect(() => {
    if (!tapped) return
    const timer = window.setTimeout(() => {
      setTapped(false)
      openCreate('top-bar')
    }, TAP_LEAD_MS)
    return () => window.clearTimeout(timer)
  }, [tapped])

  // Never while the page is hidden, the pointer is on it or the pop-up is open, and never with reduced motion.
  useEffect(() => {
    if (still) return
    let timer = 0
    const later = (wait: number) => {
      timer = window.setTimeout(play, wait)
    }
    const play = () => {
      const button = buttonRef.current
      const wait = TEASE_EVERY_MS + Math.random() * TEASE_SPREAD_MS
      if (!button || document.hidden || button.matches(':hover') || button.hasAttribute('data-on')) {
        later(wait)
        return
      }
      setTeasing(true)
      timer = window.setTimeout(() => {
        setTeasing(false)
        later(wait)
      }, TEASE_HOLD_MS)
    }
    later(TEASE_FIRST_MS)
    return () => window.clearTimeout(timer)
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
      onClick={() => {
        if (!still && window.matchMedia?.('(hover: none)').matches) setTapped(true)
        else openCreate('top-bar')
      }}
    >
      <span className="sx-create-open-glow" aria-hidden="true" />
      <span className="sx-create-open-inside" aria-hidden="true">
        <span className="sx-create-open-ais">
          {AI_CHOICES.map((choice, index) => (
            <img
              key={choice.id}
              src={choice.mark}
              alt=""
              width={24}
              height={24}
              draggable={false}
              style={{ '--at': AI_AT[index] } as CSSProperties}
            />
          ))}
        </span>
        <span className="sx-create-open-word">
          {WORD.map((letter, index) => (
            <span key={index} style={{ '--at': 0.13 + ((index + 1) * 0.74) / WORD.length } as CSSProperties}>
              {letter}
            </span>
          ))}
        </span>
        <span className="sx-create-open-sheen" />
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
      </header>
    </div>
  )
}
