// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ../library/carousel/LICENCE):
//   vendor/osu/osu/osu.Game/Overlays/Toolbar/Toolbar.cs (40px dark top bar, left/right button clusters)
//   vendor/osu/osu/osu.Game/Overlays/Toolbar/ToolbarButton.cs (hover fill, glowing active underline)
//   vendor/osu/osu/osu.Game/Overlays/Toolbar/ToolbarUserButton.cs (avatar badge + display name)
//   vendor/osu/osu/osu.Game/Overlays/Toolbar/ToolbarHomeButton.cs (return to MainMenu)
// Replaces Syntax's classic Home | Library top bar when the osu! Experience Lab is enabled.

import { Compass, Home, Play, Search, Settings, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'

export interface OsuToolbarProps {
  path: string
  settingsOpen: boolean
  userName: string
  onToggleSettings: () => void
  onNavigate: (path: string) => void
  onQuickSearch: () => void
}

function formatClock(now: Date): string {
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function OsuToolbar({
  path,
  settingsOpen,
  userName,
  onToggleSettings,
  onNavigate,
  onQuickSearch,
}: OsuToolbarProps) {
  const [clock, setClock] = useState(() => formatClock(new Date()))
  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const isHome = path === '/' || path === '/home'
  const isLearn = path === '/library' || path.startsWith('/library?')
  const isCommunity = path.startsWith('/settings/community') || path.startsWith('/community')
  const isCreate = path.startsWith('/create')
  const isProfile = path === '/profile' || path.startsWith('/profile/')
  const initial = (userName.trim()[0] || 'S').toUpperCase()

  return (
    <header className="osu-toolbar" data-testid="osu-toolbar">
      <div className="osu-toolbar-left">
        <button
          type="button"
          className="osu-tb-btn"
          data-active={settingsOpen || undefined}
          aria-expanded={settingsOpen}
          aria-label="Settings"
          title="Settings"
          onClick={onToggleSettings}
          data-testid="osu-tb-settings"
        >
          <Settings size={17} strokeWidth={2.2} aria-hidden="true" />
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <span className="osu-tb-divider" aria-hidden="true" />

        <button
          type="button"
          className="osu-tb-btn"
          data-active={isHome || undefined}
          aria-label="Home"
          title="Home"
          onClick={() => onNavigate('/')}
          data-testid="osu-tb-home"
        >
          <Home size={17} strokeWidth={2.2} aria-hidden="true" />
          <span className="osu-tb-label">Home</span>
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="osu-tb-btn"
          data-active={isLearn || undefined}
          aria-label="Learn"
          title="Learn"
          onClick={() => onNavigate('/library')}
          data-testid="osu-tb-learn"
        >
          <Play size={16} strokeWidth={2.3} aria-hidden="true" />
          <span className="osu-tb-label">Learn</span>
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="osu-tb-btn"
          data-active={isCommunity || undefined}
          aria-label="Community"
          title="Community"
          onClick={() => onNavigate('/settings/community')}
          data-testid="osu-tb-community"
        >
          <Compass size={17} strokeWidth={2.2} aria-hidden="true" />
          <span className="osu-tb-label">Community</span>
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="osu-tb-btn"
          data-active={isCreate || undefined}
          aria-label="Create"
          title="Create"
          onClick={() => onNavigate('/create')}
          data-testid="osu-tb-create"
        >
          <Wand2 size={16} strokeWidth={2.2} aria-hidden="true" />
          <span className="osu-tb-label">Create</span>
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>
      </div>

      <div className="osu-toolbar-right">
        <button
          type="button"
          className="osu-tb-btn"
          aria-label="Search Courses"
          title="Search Courses"
          onClick={onQuickSearch}
          data-testid="osu-tb-search"
        >
          <Search size={16} strokeWidth={2.2} aria-hidden="true" />
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="osu-tb-btn osu-tb-user"
          data-active={isProfile || undefined}
          aria-label="Profile"
          onClick={() => onNavigate('/profile')}
          data-testid="osu-tb-profile"
        >
          <span className="osu-tb-avatar" aria-hidden="true">
            {initial}
          </span>
          <span className="osu-tb-username">{userName}</span>
          <span className="osu-tb-underline" aria-hidden="true" />
        </button>

        <span className="osu-tb-clock" aria-hidden="true">
          {clock}
        </span>
      </div>
    </header>
  )
}
