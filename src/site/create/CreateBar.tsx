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
/** Once a visit the button shows "Create" by itself, after a short while. */
const TEASE_AFTER_MS = 9_000
const TEASE_HOLD_MS = 2_200
const TEASED_KEY = 'syntax.create.teased.v1'
/**
 * How long the AIs wiggle and shine once they are home: the last one waits 228ms, then wiggles for 520ms (create.css).
 * Any way out and home again takes longer, so a new return never finds it still set.
 */
const WIGGLE_MS = 800

function teasedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(TEASED_KEY) !== null
  } catch {
    // No storage, no way to know: stay still.
    return true
  }
}

/**
 * The way into Create from the top bar. It never changes size. At rest it is still and shows the three AIs it works
 * with. Pointed at, or reached by keyboard, a rainbow streak sweeps across: the AIs fade away and "Create" rises behind
 * it, letter by letter. Once a visit it does that by itself, with a soft rainbow ring, and goes back. A tap on a tablet,
 * where nothing can hover, plays the streak and the ring, and then the pop-up rises. On a phone the way in is the
 * menu's first key instead (CreateMenuKey). The movement is all in create.css.
 */
export function CreateOpenButton() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [tapped, setTapped] = useState(false)
  const [teasing, setTeasing] = useState(false)
  const aisRef = useRef<HTMLSpanElement>(null)
  const [wiggling, setWiggling] = useState(false)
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

  // Never with reduced motion, and not while the page or this button is out of sight. A person already on it has seen it,
  // so that counts as the visit's one time.
  useEffect(() => {
    if (still || teasedThisVisit()) return
    let timer = window.setTimeout(function play() {
      if (teasedThisVisit()) return
      const button = buttonRef.current
      if (!button || document.hidden || button.offsetParent === null) {
        timer = window.setTimeout(play, TEASE_AFTER_MS)
        return
      }
      sessionStorage.setItem(TEASED_KEY, '1')
      if (button.matches(':hover, :focus-visible, [data-on]')) return
      setTeasing(true)
      timer = window.setTimeout(() => setTeasing(false), TEASE_HOLD_MS)
    }, TEASE_AFTER_MS)
    return () => {
      window.clearTimeout(timer)
      setTeasing(false)
    }
  }, [still])

  // When the AIs are home again they wiggle once, left to right, and a glint passes over them. The left one is the first
  // to go and the last home, so its own movement is the cue: they have gone once its going really starts (a pass too
  // quick for that moves nothing), and they are all home when its return ends. Nothing has gone on first paint, so
  // nothing wiggles then. Pointed at again mid-wiggle, the wiggle just finishes as they fade (create.css).
  useEffect(() => {
    const ais = aisRef.current
    if (still || !ais) return
    let gone = false
    let timer = 0
    const shown = () => {
      const button = buttonRef.current
      return button !== null && getComputedStyle(button).getPropertyValue('--shown').trim() === '1'
    }
    const isLeftMoving = (event: TransitionEvent) =>
      event.propertyName === 'transform' && event.target === ais.firstElementChild
    const onStart = (event: TransitionEvent) => {
      if (isLeftMoving(event) && shown()) gone = true
    }
    const onEnd = (event: TransitionEvent) => {
      if (!isLeftMoving(event) || !gone || shown()) return
      gone = false
      window.clearTimeout(timer)
      setWiggling(true)
      timer = window.setTimeout(() => setWiggling(false), WIGGLE_MS)
    }
    ais.addEventListener('transitionstart', onStart)
    ais.addEventListener('transitionend', onEnd)
    return () => {
      ais.removeEventListener('transitionstart', onStart)
      ais.removeEventListener('transitionend', onEnd)
      window.clearTimeout(timer)
      setWiggling(false)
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
      data-wiggle={wiggling || undefined}
      aria-label="Create a course with your AI"
      onClick={() => {
        if (!still && window.matchMedia?.('(hover: none)').matches) setTapped(true)
        else openCreate('top-bar')
      }}
    >
      <span className="sx-create-open-glow" aria-hidden="true" />
      <span className="sx-create-open-inside" aria-hidden="true">
        <span className="sx-create-open-ais" ref={aisRef}>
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
          <span className="sx-create-open-glint" />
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
