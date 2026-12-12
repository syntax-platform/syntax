import { useRef } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import { Button, IconButton } from '../ui/action'
import type { RouteState } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import { SiteMenu } from '../frame/SiteMenu'
import { readCreateReturn } from './returnPath'
import './create.css'

type CreateTab = 'new' | 'courses'

export function createTab(path: string): CreateTab {
  if (path === '/create/courses' || path.startsWith('/create/course/')) return 'courses'
  return 'new'
}

export function CreateOpenButton({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <a
      href="#/create"
      className="sx-create-open sx-pressable"
      data-testid="create-open"
      aria-label="Create a course"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate('/create')
      }}
    >
      <span className="sx-create-open-plus" aria-hidden="true">
        <Plus size={14} strokeWidth={2.5} />
      </span>
      <span className="sx-create-open-word sx-mark-rainbow">Create</span>
    </a>
  )
}

export function CreateTrail() {
  return (
    <span className="sx-create-trail sx-mark-rainbow" data-testid="create-trail">
      Create
    </span>
  )
}

function CreateTabs({
  path,
  onNavigate,
  label,
  testId,
}: {
  path: string
  onNavigate: (path: string) => void
  label: string
  testId: string
}) {
  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const active = createTab(path)
  const pill = useSlidingPill<CreateTab>(active, [navRef, trackRef])
  const tabs = [
    { id: 'new' as const, label: 'New', path: '/create' },
    { id: 'courses' as const, label: 'Your Courses', path: '/create/courses' },
  ]
  return (
    <nav
      ref={navRef}
      className="sx-capsule"
      aria-label={label}
      data-ready={pill.ready ? 'true' : undefined}
      data-testid={testId}
    >
      <div ref={trackRef} className="sx-capsule-track">
        <span className="sx-capsule-pill" data-place="measured" aria-hidden="true" ref={pill.pillRef} style={pill.pillStyle} />
        {tabs.map(tab => {
          const on = active === tab.id
          return (
            <a
              key={tab.id}
              ref={pill.register(tab.id)}
              href={`#${tab.path}`}
              data-nav-tab={tab.id}
              data-active={on || undefined}
              aria-current={on ? 'page' : undefined}
              className="sx-capsule-item"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate(tab.path)
              }}
            >
              <span className="sx-capsule-label">{tab.label}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}

export function CreateDeskNav({
  route,
  onNavigate,
}: {
  route: RouteState
  onNavigate: (path: string) => void
}) {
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
      <CreateTabs path={route.cleanPath} onNavigate={onNavigate} label="Create" testId="create-tabs" />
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
          Syntax <CreateTrail />
        </span>
        {menu && <SiteMenu {...menu} onNavigate={onNavigate} path={route.cleanPath} placement="phone" />}
      </header>
      <div className="sx-phone-settings-subbar">
        <CreateTabs path={route.cleanPath} onNavigate={onNavigate} label="Create" testId="create-tabs-phone" />
      </div>
    </div>
  )
}
