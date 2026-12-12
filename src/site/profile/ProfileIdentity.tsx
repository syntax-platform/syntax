import type { ReactNode } from 'react'

/**
 * The piece under the orbit (owner, 2026-12-09 13:10: "the Ada top piece is
 * unconvincing ... a prominent Leave (demo) and Sign Up button, maybe at the
 * top"). Top to bottom, one idea per line:
 *
 *   status capsule   where this account stands, with its one main action
 *   name             the largest text on the page
 *   account line     what that means, in plain words
 *   stat line        three numbers, the same everywhere on Profile
 *   quiet actions    anything else (Sync Now, Sign Out)
 */
export interface ProfileIdentityStat {
  key: string
  value: number
  label: string
}

export interface ProfileIdentityProps {
  status: string
  /** green: synced; amber: paused or demo; grey: on this device only. */
  tone: 'ok' | 'note' | 'plain'
  action: ReactNode
  name: string
  line: string
  stats: readonly ProfileIdentityStat[]
  quietActions?: ReactNode
}

export function ProfileIdentity({ status, tone, action, name, line, stats, quietActions }: ProfileIdentityProps) {
  return (
    <div className="sx-profile-id" data-testid="profile-identity">
      <div className="sx-profile-id-capsule" data-testid="profile-hero-actions">
        <span className="sx-profile-id-status" data-tone={tone} data-testid="profile-status">
          <span className="sx-profile-id-dot" aria-hidden="true" />
          <span>{status}</span>
        </span>
        {action}
      </div>
      <h1 className="sx-profile-id-name" data-testid="profile-display-name">
        {name}
      </h1>
      <p className="sx-profile-subtitle" data-testid="profile-sync-line">
        {line}
      </p>
      {stats.length > 0 && (
        <ul className="sx-profile-id-stats" aria-label="At a Glance" data-testid="profile-id-stats">
          {stats.map(item => (
            <li key={item.key} className="sx-profile-id-stat">
              <span className="sx-profile-id-stat-value">{item.value}</span>
              <span className="sx-profile-id-stat-label">{item.label}</span>
            </li>
          ))}
        </ul>
      )}
      {quietActions && <div className="sx-profile-id-quiet">{quietActions}</div>}
    </div>
  )
}
