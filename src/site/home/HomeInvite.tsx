import { useState } from 'react'
import { SchoolCrest } from '../student/SchoolCrest'
import { logInfo, logWarn } from '../core/log'
import type { DemoSchool } from '../student/demoData'

/** Hidden for good once you say Not Now: Home asks once and never nags. */
const HIDDEN_KEY = 'syntax.home.school-invite-hidden.v1'

/**
 * On your own, Home mentions once that learning with your school is the recommended way: your teachers set the
 * lessons and you see what is due. It sits after what you are doing, never in front of it.
 */
export function HomeInvite({ school, onJoin }: { school: DemoSchool | null; onJoin: () => void }) {
  const [hidden, setHidden] = useState(readHidden)
  if (hidden) return null

  const hide = () => {
    setHidden(true)
    try {
      localStorage.setItem(HIDDEN_KEY, '1')
    } catch {
      logWarn('home', 'home.invite_hide_not_kept', 'Not Now could not be kept, so the school card may come back.')
    }
    logInfo('home', 'home.invite_hidden', 'Hid the school card on Home.')
  }

  return (
    <aside className="sx-home-invite" aria-labelledby="home-invite-title" data-testid="home-school-invite">
      {school && <SchoolCrest school={school} size={44} />}
      <div className="sx-home-invite-words">
        <p className="sx-home-invite-tag">Recommended</p>
        <h2 className="sx-home-invite-title" id="home-invite-title">
          {school ? `Back to ${school.name}` : 'Learn With Your School'}
        </h2>
        <p className="sx-home-invite-line">Your teachers set the lessons, and you always know what is due.</p>
      </div>
      <div className="sx-home-invite-actions">
        <button type="button" className="sx-home-invite-go" onClick={onJoin} data-testid="home-school-invite-join">
          {school ? 'Switch to School' : 'Join Your School'}
        </button>
        <button type="button" className="sx-home-invite-hide" onClick={hide} data-testid="home-school-invite-hide">
          Not Now
        </button>
      </div>
    </aside>
  )
}

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === '1'
  } catch {
    return false
  }
}
