// Connect tab inside Syntax Create: ConnectPanel beside the Course Components overview.
import type { ReactNode } from 'react'
import { ConnectPanel } from '../connect/ConnectPanel'
import { CreateMoreButton } from '../CreateMoreButton'
import type { ConnectAi } from '../createPlace'

const A = 'var(--sx-accent)'
const COMPONENTS: { name: string; does: string; draw: ReactNode }[] = [
  { name: 'Read', does: 'Read a short idea', draw: <><rect x="4" y="6" width="18" height="15" rx="3" fill={A} opacity="0.3" /><path d="M27 9h32M27 15h24M4 27h55M4 33h55M4 39h36" /></> },
  { name: 'Choose One', does: 'Pick the right answer', draw: <><rect x="4" y="3" width="56" height="10" rx="5" /><rect x="4" y="17" width="56" height="10" rx="5" stroke={A} /><rect x="4" y="31" width="56" height="10" rx="5" /><circle cx="11" cy="22" r="2.6" fill={A} stroke="none" /></> },
  { name: 'Choose Many', does: 'Pick every right one', draw: <><rect x="4" y="3" width="56" height="10" rx="4" stroke={A} /><rect x="4" y="17" width="56" height="10" rx="4" /><rect x="4" y="31" width="56" height="10" rx="4" stroke={A} /><path d="M8.5 8l2 2 3.5-4M8.5 36l2 2 3.5-4" stroke={A} /></> },
  { name: 'Keypad', does: 'Type a number', draw: <><rect x="14" y="2" width="36" height="10" rx="3" /><path d="M20 7h8" stroke={A} /><g fill="currentColor" stroke="none" opacity="0.5"><rect x="14" y="16" width="10" height="7" rx="2" /><rect x="27" y="16" width="10" height="7" rx="2" /><rect x="40" y="16" width="10" height="7" rx="2" /><rect x="14" y="26" width="10" height="7" rx="2" /><rect x="27" y="26" width="10" height="7" rx="2" /><rect x="40" y="26" width="10" height="7" rx="2" /><rect x="14" y="36" width="23" height="7" rx="2" /></g><rect x="40" y="36" width="10" height="7" rx="2" fill={A} stroke="none" /></> },
  { name: 'Graph', does: 'Drag and watch it move', draw: <><path d="M6 3v30h54" /><path d="M8 31C22 30 30 22 36 12s14-8 22-9" stroke={A} /><path d="M10 40h44" /><circle cx="36" cy="40" r="3.4" fill={A} stroke="none" /></> },
  { name: 'Match Pairs', does: 'Join each pair', draw: <><rect x="3" y="4" width="18" height="9" rx="3" /><rect x="3" y="17" width="18" height="9" rx="3" /><rect x="3" y="30" width="18" height="9" rx="3" /><rect x="43" y="4" width="18" height="9" rx="3" /><rect x="43" y="17" width="18" height="9" rx="3" /><rect x="43" y="30" width="18" height="9" rx="3" /><path d="M21 8.5L43 34.5M21 21.5L43 8.5" stroke={A} /></> },
  { name: 'Put in Order', does: 'Drag steps into place', draw: <><g fill={A} stroke="none"><circle cx="9" cy="8" r="4" /><circle cx="9" cy="22" r="4" opacity="0.6" /><circle cx="9" cy="36" r="4" opacity="0.3" /></g><rect x="17" y="3" width="43" height="10" rx="4" /><rect x="17" y="17" width="43" height="10" rx="4" /><rect x="17" y="31" width="43" height="10" rx="4" /></> },
  { name: 'Build From Tiles', does: 'Make it from tiles', draw: <><path d="M5 12h10M21 9l4 4m0-4l-4 4" /><rect x="31" y="4" width="14" height="13" rx="3" stroke={A} strokeDasharray="3 2.5" /><path d="M50 10h8M50 14h8" /><rect x="8" y="28" width="12" height="12" rx="3" /><rect x="26" y="28" width="12" height="12" rx="3" fill={A} opacity="0.3" /><rect x="44" y="28" width="12" height="12" rx="3" /></> },
]

export function ConnectTab({ ai, onNavigate }: { ai: ConnectAi | null; onNavigate: (path: string) => void }) {
  return (
    <div className="sx-space-two" data-testid="space-connect-tab">
      <div>
        <div className="sx-space-intro">
          <div>
            <h1 className="sx-space-title">Connect</h1>
            <p className="sx-space-lead">Connect it once. Then ask it for any course.</p>
          </div>
          <CreateMoreButton />
        </div>
        <ConnectPanel ai={ai} onNavigate={onNavigate} />
      </div>
      <div>
        <h2 className="sx-space-label sx-space-label-top">Course Components</h2>
        <p className="sx-space-lead sx-space-lead-small">
          Every page of a course is one of these. Your AI picks them, and each one checks the answer and says why.
        </p>
        <ul className="sx-space-glance">
          {COMPONENTS.map(item => (
            <li key={item.name}>
              <svg viewBox="0 0 64 44" aria-hidden="true">
                {item.draw}
              </svg>
              <span className="sx-space-glance-name">{item.name}</span>
              <span className="sx-space-glance-does">{item.does}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
