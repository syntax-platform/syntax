import { useEffect } from 'react'
import { logWarn } from '../log'
import { Slot } from '../slots/Slot'
import type { ColorModePreference } from '../theme/colorMode'

interface NavigateProps {
  onNavigate: (path: string) => void
}

export function HomePlaceholder({
  firstName,
  onNavigate,
}: NavigateProps & { firstName: string | null }) {
  const greeting = firstName ? `Welcome back, ${firstName}` : 'Welcome back'

  return (
    <section className="sx-placeholder-stack" data-testid="page-home">
      <h1 className="sx-placeholder-lead">{greeting}</h1>
      <p className="sx-placeholder-copy">
        Home is being rebuilt. Your next lesson and your courses in progress will appear here in the
        next slice.
      </p>
      <div className="sx-course-links">
        <a
          href="#/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes"
          className="sx-site-btn-primary sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/course/mpm2d-analytic-geometry/lesson/u2-l1-slopes')
          }}
        >
          Start Analytic Geometry
        </a>
        <a
          href="#/library"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/library')
          }}
        >
          Open your Library
        </a>
      </div>
      <Slot name="home.after-lead" />
    </section>
  )
}

export function LibraryPlaceholder({
  searchValue,
  onNavigate,
}: NavigateProps & { searchValue: string }) {
  const trimmed = searchValue.trim()

  return (
    <section className="sx-placeholder-stack" data-testid="page-library">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Library</h1>
        <a
          href="#/add"
          className="sx-page-action-link sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/add')
          }}
        >
          Add a course
        </a>
      </div>
      <p className="sx-placeholder-copy">
        {trimmed
          ? `Filtering your Library for "${trimmed.slice(0, 24)}". The full course collection is being rebuilt in the next slice.`
          : 'Your Library is being rebuilt. Every course you have will appear here as one even collection.'}
      </p>
      <div className="sx-course-links">
        <a
          href="#/course/mpm2d-analytic-geometry"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/course/mpm2d-analytic-geometry')
          }}
        >
          Analytic Geometry
        </a>
        <a
          href="#/course/thinking-in-code"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/course/thinking-in-code')
          }}
        >
          Thinking in Code
        </a>
      </div>
    </section>
  )
}

export function ProfilePlaceholder({ onNavigate }: NavigateProps) {
  return (
    <section className="sx-placeholder-stack" data-testid="page-profile">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Profile</h1>
        <a
          href="#/settings"
          className="sx-page-action-link sx-desk-only-action sx-pressable"
          data-testid="profile-settings-link"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/settings')
          }}
        >
          Settings
        </a>
      </div>
      <p className="sx-placeholder-copy">
        Profile is being rebuilt. Your progress, account and what is saved on this device will live
        here.
      </p>
    </section>
  )
}

export function SettingsPlaceholder({
  colorMode,
  onChangeColorMode,
  onNavigate,
}: {
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => void
  onNavigate?: (path: string) => void
}) {
  const options: Array<{ id: ColorModePreference; label: string }> = [
    { id: 'system', label: 'Match device' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ]

  return (
    <section className="sx-placeholder-stack" data-testid="page-settings">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Settings</h1>
      </div>

      <div className="sx-setting-group">
        <h2 className="sx-setting-label">Color mode</h2>
        <p className="sx-setting-help">
          Follows your device until you pick light or dark.
        </p>
        <div className="sx-segmented-control" role="group" aria-label="Color mode">
          {options.map(option => (
            <button
              key={option.id}
              type="button"
              className="sx-segmented-option sx-pressable"
              aria-pressed={colorMode === option.id}
              onClick={() => onChangeColorMode(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <p className="sx-placeholder-copy">
        Other settings for sound, Sema and how Syntax behaves are being rebuilt.
      </p>

      <div>
        <a
          href="#/welcome?from=settings"
          className="sx-page-action-link sx-pressable"
          data-testid="settings-see-welcome"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            if (!onNavigate) return
            event.preventDefault()
            onNavigate('/welcome?from=settings')
          }}
        >
          See the welcome page again
        </a>
      </div>
    </section>
  )
}

export function ExtensionsPlaceholder() {
  return (
    <section className="sx-placeholder-stack" data-testid="page-extensions">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Extensions</h1>
      </div>
      <p className="sx-placeholder-copy">
        Extensions is being rebuilt. Every course and tool added to Syntax on this device will be
        listed here to turn off, remove or repair.
      </p>
    </section>
  )
}

export function AddPlaceholder() {
  return (
    <section className="sx-placeholder-stack" data-testid="page-add">
      <div className="sx-page-header">
        <h1 className="sx-page-title">Add</h1>
      </div>
      <p className="sx-placeholder-copy">
        Add is being rebuilt. You will be able to find courses and tools, choose a file or paste a
        link here.
      </p>
    </section>
  )
}

export function NotHerePage({
  path,
  onNavigate,
}: NavigateProps & { path: string }) {
  useEffect(() => {
    logWarn('router', 'route.not_found', `No screen matched "${path}".`, { path })
  }, [path])

  return (
    <section className="sx-state-block" data-testid="page-not-here">
      <h1 className="sx-state-heading">There&apos;s nothing at this address.</h1>
      <p className="sx-state-copy">It may have moved, or the link may be wrong.</p>
      <div className="sx-state-actions">
        <a
          href="#/"
          className="sx-site-btn-primary sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/')
          }}
        >
          Go Home
        </a>
        <a
          href="#/library"
          className="sx-btn-outline sx-pressable"
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onNavigate('/library')
          }}
        >
          Open your Library
        </a>
      </div>
    </section>
  )
}
