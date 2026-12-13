import { useEffect, useRef, useState } from 'react'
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
import { playSequence, type SequenceParts } from './openSequence'
import { markTeased, teasedThisVisit } from './tease'
import './create.css'

/** Each letter of the word, so each can move on its own. */
const WORD = [...'Create']
/** The button's width (create.css, --wide), which the streak crosses. */
const WIDE = 84
/** How long a tap's own movement runs before the pop-up rises over it. */
const TAP_LEAD_MS = 420
/** Once a visit the button plays by itself after a short while, and counts as doing so (its ring) for TEASE_HOLD_MS. */
const TEASE_AFTER_MS = 9_000
const TEASE_HOLD_MS = 2_200

/**
 * The way into Create from the top bar. It never changes size. At rest it is still and says "Create". Pointed at, or
 * reached by keyboard, it plays its one movement once (openSequence.ts): a rainbow streak sweeps across and the three
 * AIs it works with swipe in behind it, then a streak comes back from the right and "Create" slides back in. Then it is
 * over, wherever the pointer is. While it plays nothing starts it again, and leaving does nothing (owner, 2026-12-13).
 * Once a visit it plays by itself, with a soft rainbow ring. A tap on a tablet, where nothing can hover, plays it with
 * the ring, and then the pop-up rises. A phone has no room for it in the bar: there Create is in the menu
 * (CreateMenuKey).
 */
export function CreateOpenButton() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tapped, setTapped] = useState(false)
  const [teasing, setTeasing] = useState(false)
  const sheetOpen = useCreateSheet() !== null
  const still = useReducedMotion() ?? false
  const parts = useRef<SequenceParts>({ streak: null, letters: [], ais: [] }).current
  const playing = useRef(false)
  const play = (quick = false) => {
    if (playing.current) return
    playing.current = true
    void playSequence(parts, WIDE, still, quick).finally(() => {
      playing.current = false
    })
  }

  useEffect(() => {
    if (!tapped) return
    const timer = window.setTimeout(() => {
      setTapped(false)
      openCreate('top-bar')
    }, TAP_LEAD_MS)
    return () => window.clearTimeout(timer)
  }, [tapped])

  // Never with reduced motion, and not while the page or this button is out of sight (the phone and desk bars each have
  // one). A person already on it has seen it, so that counts as the visit's one time.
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
      play()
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
      onPointerEnter={event => event.pointerType === 'mouse' && play()}
      onFocus={event => event.currentTarget.matches(':focus-visible') && play()}
      onClick={() => {
        if (!still && window.matchMedia?.('(hover: none)').matches) {
          setTapped(true)
          play(true)
        } else openCreate('top-bar')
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
              width={32}
              height={32}
              draggable={false}
              ref={element => {
                parts.ais[index] = element
              }}
            />
          ))}
        </span>
        <span className="sx-create-open-word">
          {WORD.map((letter, index) => (
            <span
              key={index}
              ref={element => {
                parts.letters[index] = element
              }}
            >
              {letter}
            </span>
          ))}
        </span>
        <span className="sx-create-open-sheen">
          <span
            className="sx-create-open-streak"
            ref={element => {
              parts.streak = element
            }}
          />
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
      </header>
    </div>
  )
}
