import { SchoolCrest, TeacherAvatar } from './TeacherAvatar'
import type { StudentMode } from './studentStore'
import './modePreview.css'

/**
 * Small moving preview of each Syntax mode (EXPERIENCE.md sections 2, 4.1, 9.2).
 * Shown in onboarding Step 2 ("How Do You Want to Learn?") and in Settings -> General -> Mode.
 * Animates only transform and opacity (N41) and pauses under prefers-reduced-motion.
 */
export function ModePreview({ mode, compact = false }: { mode: StudentMode; compact?: boolean }) {
  if (mode === 'school') {
    return (
      <div
        className={`sx-mode-prev is-school${compact ? ' is-compact' : ''}`}
        aria-hidden="true"
        data-testid="mode-preview-school"
      >
        <div className="sx-mp-bar">
          <div className="sx-mp-capsule">
            <span className="sx-mp-tab">Home</span>
            <span className="sx-mp-tab is-active">
              <SchoolCrest school={{ mark: 'SA', colour: 'blue' }} size={12} />
              Study Academy
            </span>
          </div>
          <span className="sx-mp-bubble">Others</span>
        </div>
        <div className="sx-mp-pockets">
          <div className="sx-mp-pocket is-blue">
            <div className="sx-mp-cards">
              <span className="sx-mp-card is-c1" />
              <span className="sx-mp-card is-c2" />
              <span className="sx-mp-card is-c3" />
            </div>
            <div className="sx-mp-front">
              <span className="sx-mp-pname">Math 10</span>
              <span className="sx-mp-teacher">
                <TeacherAvatar avatar="teacher-a" name="" size={14} />
                Teacher A
              </span>
            </div>
          </div>
          <div className="sx-mp-pocket is-orange">
            <div className="sx-mp-cards">
              <span className="sx-mp-card is-c1" />
              <span className="sx-mp-card is-c2" />
            </div>
            <div className="sx-mp-front">
              <span className="sx-mp-pname">Motion</span>
              <span className="sx-mp-teacher">
                <TeacherAvatar avatar="teacher-b" name="" size={14} />
                Teacher B
              </span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`sx-mode-prev is-solo${compact ? ' is-compact' : ''}`}
      aria-hidden="true"
      data-testid="mode-preview-solo"
    >
      <div className="sx-mp-bar">
        <div className="sx-mp-capsule">
          <span className="sx-mp-tab">Home</span>
          <span className="sx-mp-tab is-active">Library</span>
        </div>
      </div>
      <div className="sx-mp-shelves">
        <div className="sx-mp-shelf">
          <span className="sx-mp-shelf-label">Math</span>
          <div className="sx-mp-row">
            <span className="sx-mp-tile is-blue" />
            <span className="sx-mp-tile is-rose" />
            <span className="sx-mp-tile is-sky" />
          </div>
        </div>
        <div className="sx-mp-shelf">
          <span className="sx-mp-shelf-label">Science</span>
          <div className="sx-mp-row">
            <span className="sx-mp-tile is-orange" />
            <span className="sx-mp-tile is-teal" />
            <span className="sx-mp-tile is-emerald" />
          </div>
        </div>
      </div>
    </div>
  )
}
