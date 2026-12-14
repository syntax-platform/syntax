import { SchoolCrest, TeacherAvatar } from './TeacherAvatar'
import type { StudentMode } from './studentStore'
import './modePreview.css'

/**
 * Crisp miniature UI preview for With My School and On My Own modes
 * (EXPERIENCE.md sections 2, 4.1, 9.2).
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
              <SchoolCrest school={{ mark: 'SA', colour: 'blue' }} size={13} />
              <span>Study Academy</span>
            </span>
          </div>
          <span className="sx-mp-bubble">Others</span>
        </div>

        <div className="sx-mp-classes">
          <div className="sx-mp-class-row is-blue">
            <div className="sx-mp-class-meta">
              <TeacherAvatar avatar="teacher-a" name="" size={18} />
              <div className="sx-mp-class-words">
                <span className="sx-mp-class-name">Math 10</span>
                <span className="sx-mp-class-teacher">Teacher A</span>
              </div>
            </div>
            <div className="sx-mp-class-tiles">
              <span className="sx-mp-mini-tile is-blue" />
              <span className="sx-mp-mini-tile is-sky" />
            </div>
          </div>

          <div className="sx-mp-class-row is-orange">
            <div className="sx-mp-class-meta">
              <TeacherAvatar avatar="teacher-b" name="" size={18} />
              <div className="sx-mp-class-words">
                <span className="sx-mp-class-name">Motion &amp; Waves</span>
                <span className="sx-mp-class-teacher">Teacher B</span>
              </div>
            </div>
            <div className="sx-mp-class-tiles">
              <span className="sx-mp-mini-tile is-orange" />
              <span className="sx-mp-mini-tile is-teal" />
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
