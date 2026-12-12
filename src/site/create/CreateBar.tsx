import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, Plus } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AI_CHOICES } from './ai'
import { openCreate, useCreateSheet } from './createSheetState'
import { readCreateReturn } from './returnPath'
import './create.css'

/** How long a tap's own movement runs before the pop-up rises over it. */
const TAP_LEAD_MS = 260

/**
 * The way into Create from the top bar: an ink plus and the three AIs it works with, inside a slow rainbow edge. It
 * never changes size. Under a mouse the plus rolls across and sweeps the AIs out while "Create" slides in behind it.
 * Under a finger, where nothing can hover, a tap floods the button with ink from the plus and "Create" springs up in
 * it; then the pop-up rises, and the ink drains back when it closes. The movement is all in create.css.
 */
export function CreateOpenButton() {
  const [tapped, setTapped] = useState(false)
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

  return (
    <button
      type="button"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      data-on={tapped || sheetOpen || undefined}
      aria-label="Create a course with your AI"
      onClick={() => {
        if (!still && window.matchMedia?.('(hover: none)').matches) setTapped(true)
        else openCreate('top-bar')
      }}
    >
      <span className="sx-create-open-ring" aria-hidden="true" />
      <span className="sx-create-open-inside" aria-hidden="true">
        <span className="sx-create-open-flood" />
        <span className="sx-create-open-word">Create</span>
        <span className="sx-create-open-ais">
          {AI_CHOICES.map(choice => (
            <img key={choice.id} src={choice.mark} alt="" width={24} height={24} draggable={false} />
          ))}
        </span>
        <span className="sx-create-open-plus">
          <Plus size={14} strokeWidth={2.6} />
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
