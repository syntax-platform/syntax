import { useRef } from 'react'
import { CapsuleArrows, useCapsuleOverflow } from '../components/capsule/CapsuleArrows'
import { useSlidingPill } from '../components/capsule/useSlidingPill'
import type { SettingsTab } from './routeState'
import { useStudentState } from '../v3/studentStore'

// Settings' own sections take the tab bar's place (EXPERIENCE.md 9.1). Classes only With My School.
const ALL_SETTINGS_TABS: ReadonlyArray<{ id: SettingsTab; label: string; path: string; school?: true }> = [
  { id: 'general', label: 'General', path: '/settings' },
  { id: 'classes', label: 'Classes', path: '/settings/classes', school: true },
  { id: 'courses', label: 'Installed', path: '/settings/courses' },
]

export function SettingsTabs({ active, onNavigate }: {
  active: SettingsTab | null
  onNavigate: (path: string) => void
}) {
  const { mode } = useStudentState()
  const SETTINGS_TABS = ALL_SETTINGS_TABS.filter(tab => !tab.school || mode === 'school')
  const scroller = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const pill = useSlidingPill(active, [scroller, track])
  const overflow = useCapsuleOverflow(scroller, track, active)

  return (
    <nav
      className="sx-capsule sx-settings-tabs"
      aria-label="Settings sections"
      data-ready={pill.ready || undefined}
      data-overflow="true"
      data-left={overflow.hasLeft || undefined}
      data-right={overflow.hasRight || undefined}
    >
      <div ref={scroller} className="sx-capsule-scroll">
        <div ref={track} className="sx-capsule-track">
          {active && (
            <span
              className="sx-capsule-pill"
              data-place="measured"
              data-testid="active-tab-pill"
              aria-hidden="true"
              ref={pill.pillRef}
              style={pill.pillStyle}
            />
          )}
          {SETTINGS_TABS.map(({ id, label, path }, index) => (
            <a
              key={id}
              ref={pill.register(id)}
              href={`#${path}`}
              data-nav-tab={id}
              data-active={active === id || undefined}
              aria-current={active === id ? 'page' : undefined}
              className="sx-capsule-item"
              onFocus={event => overflow.reveal(event.currentTarget)}
              onKeyDown={event => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                event.preventDefault()
                const direction = event.key === 'ArrowRight' ? 1 : -1
                const count = SETTINGS_TABS.length
                const next = SETTINGS_TABS[(index + direction + count) % count]!
                pill.itemFor(next.id)?.focus({ preventScroll: true })
              }}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                onNavigate(path)
              }}
            >
              <span className="sx-capsule-label" data-label={label}>{label}</span>
            </a>
          ))}
        </div>
      </div>
      <CapsuleArrows overflow={overflow} prevLabel="Show Earlier Tabs" nextLabel="Show More Tabs" />
    </nav>
  )
}
