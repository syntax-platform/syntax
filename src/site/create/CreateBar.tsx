import { ArrowLeft, Plus } from 'lucide-react'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { AI_CHOICES } from './ai'
import { openCreate } from './createSheetState'
import { readCreateReturn } from './returnPath'
import './create.css'

/**
 * The way into Create from the top bar: an ink plus and the three AIs it works with, inside a slow
 * rainbow edge. On a desk, pointing at it opens it to say "Create".
 * The movement is all in create.css, so pointing away halfway simply turns it round.
 */
export function CreateOpenButton() {
  return (
    <button
      type="button"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      aria-label="Create a course with your AI"
      onClick={() => openCreate('top-bar')}
    >
      <span className="sx-create-open-stage" aria-hidden="true">
        <span className="sx-create-open-edge">
          <span className="sx-create-open-ring" />
        </span>
        <span className="sx-create-open-inside">
          <span className="sx-create-open-fill" />
        </span>
        <span className="sx-create-open-word">Create</span>
        <span className="sx-create-open-plus">
          <Plus size={14} strokeWidth={2.6} />
        </span>
        <span className="sx-create-open-ais">
          {AI_CHOICES.map(choice => (
            <img key={choice.id} src={choice.mark} alt="" width={24} height={24} draggable={false} />
          ))}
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
