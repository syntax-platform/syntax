import { SchoolCrest, TeacherAvatar } from './TeacherAvatar'
import type { StudentMode } from './studentStore'
import './modePreview.css'

/**
 * Hand-crafted miniature UI preview for With My School and On My Own modes
 * (EXPERIENCE.md sections 2, 4.1, 9.2).
 * Uses structured miniature lesson cards rather than flat colour bars.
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
            <div className="sx-mp-class-head">
              <TeacherAvatar avatar="teacher-a" name="" size={20} />
              <div className="sx-mp-class-words">
                <span className="sx-mp-class-name">Foundations of Math</span>
                <span className="sx-mp-class-teacher">Teacher A</span>
              </div>
            </div>
            <div className="sx-mp-mini-shelf">
              <span className="sx-mp-lesson is-blue">
                <span className="sx-mp-lesson-band" />
                <span className="sx-mp-lesson-line" />
              </span>
              <span className="sx-mp-lesson is-sky">
                <span className="sx-mp-lesson-band" />
                <span className="sx-mp-lesson-line is-short" />
              </span>
            </div>
          </div>

          <div className="sx-mp-class-row is-orange">
            <div className="sx-mp-class-head">
              <TeacherAvatar avatar="teacher-b" name="" size={20} />
              <div className="sx-mp-class-words">
                <span className="sx-mp-class-name">Motion and Waves</span>
                <span className="sx-mp-class-teacher">Teacher B</span>
              </div>
            </div>
            <div className="sx-mp-mini-shelf">
              <span className="sx-mp-lesson is-orange">
                <span className="sx-mp-lesson-band" />
                <span className="sx-mp-lesson-line" />
              </span>
              <span className="sx-mp-lesson is-teal">
                <span className="sx-mp-lesson-band" />
                <span className="sx-mp-lesson-line is-short" />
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
            <span className="sx-mp-card is-blue">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar" />
            </span>
            <span className="sx-mp-card is-rose">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar is-short" />
            </span>
            <span className="sx-mp-card is-sky">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar" />
            </span>
          </div>
        </div>
        <div className="sx-mp-shelf">
          <span className="sx-mp-shelf-label">Science</span>
          <div className="sx-mp-row">
            <span className="sx-mp-card is-orange">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar" />
            </span>
            <span className="sx-mp-card is-teal">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar is-short" />
            </span>
            <span className="sx-mp-card is-emerald">
              <span className="sx-mp-card-art" />
              <span className="sx-mp-card-bar" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
