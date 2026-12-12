import { useEffect, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AI_CHOICES } from './ai'
import { openCreate } from './createSheetState'
import { readCreateReturn } from './returnPath'
import { usePhone, usePrefersReducedMotion } from './useMedia'
import './create.css'

/** The word shows once a visit, a moment after the page opens, so a newcomer learns what it is. */
const INTRO_KEY = 'syntax.create.button-intro'
const INTRO_DELAY_MS = 1400
const INTRO_SHOW_MS = 3600

const ease = [0.22, 1, 0.36, 1] as const

function introDue(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === null
  } catch {
    return false
  }
}

function markIntroShown(): void {
  try {
    sessionStorage.setItem(INTRO_KEY, '1')
  } catch {
    // Seeing it again next time is fine.
  }
}

/**
 * The way into Create from the top bar: an ink plus and the three AIs it works with, inside a slow
 * rainbow edge. On a desk, pointing at it (or focusing it) widens it to say "Create", and it says so
 * once a visit on its own. A phone keeps it compact. It opens the Create pop-up over the page.
 */
export function CreateOpenButton() {
  const reduced = usePrefersReducedMotion()
  const phone = usePhone()
  const [pointed, setPointed] = useState(false)
  const [intro, setIntro] = useState(false)
  const open = !phone && (pointed || intro)

  useEffect(() => {
    if (phone || !introDue()) return
    let hide = 0
    const show = window.setTimeout(() => {
      markIntroShown()
      setIntro(true)
      hide = window.setTimeout(() => setIntro(false), INTRO_SHOW_MS)
    }, INTRO_DELAY_MS)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
    }
  }, [phone])

  const move = reduced ? { duration: 0 } : { duration: 0.42, ease }

  return (
    <m.button
      layout
      transition={move}
      type="button"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      data-open={open || undefined}
      aria-label="Create a course with your AI"
      title="Create a course with your AI"
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') setPointed(true)
      }}
      onPointerLeave={() => setPointed(false)}
      onFocus={event => {
        if (event.currentTarget.matches(':focus-visible')) setPointed(true)
      }}
      onBlur={() => setPointed(false)}
      onClick={() => openCreate('top-bar')}
    >
      <span className="sx-create-open-ring" aria-hidden="true" />
      <span className="sx-create-open-fill" aria-hidden="true" />
      <m.span layout="position" transition={move} className="sx-create-open-plus" aria-hidden="true">
        <Plus size={14} strokeWidth={2.6} />
      </m.span>
      <AnimatePresence initial={false} mode="popLayout">
        {open && (
          <m.span
            key="word"
            className="sx-create-open-word"
            aria-hidden="true"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0, transition: reduced ? { duration: 0 } : { duration: 0.32, delay: 0.08, ease } }}
            exit={{ opacity: 0, x: -6, transition: { duration: reduced ? 0 : 0.14 } }}
          >
            Create
          </m.span>
        )}
      </AnimatePresence>
      <m.span layout="position" transition={move} className="sx-create-open-ais" aria-hidden="true">
        {AI_CHOICES.map(choice => (
          <img key={choice.id} src={choice.mark} alt="" width={24} height={24} draggable={false} />
        ))}
      </m.span>
    </m.button>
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
