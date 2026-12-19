import { SchoolCrest, TeacherAvatar } from './TeacherAvatar'
import type { StudentMode } from './studentStore'
import './modePreview.css'

/**
 * Tactile mini-diorama art for With My School and On My Own modes
 * (AGREED.md R1, designer-n.md 2.1C).
 * - School: The Study Academy cobalt shield + miniature coloured class tiles (Math & Science)
 *   with teacher portraits and Due Friday tag. Never says "Others" or "Foundations of Math".
 * - Solo: Three crisp 3D lesson objects (Unit Circle, Orbit, Die) on a calm shelf.
 */
export function ModePreview({ mode, compact = false }: { mode: StudentMode; compact?: boolean }) {
  if (mode === 'school') {
    return (
      <div
        className={`sx-mode-prev is-school${compact ? ' is-compact' : ''}`}
        aria-hidden="true"
        data-testid="mode-preview-school"
      >
        <div className="sx-mp-diorama-school">
          <div className="sx-mp-crest-stand">
            <SchoolCrest school={{ mark: 'SA', colour: 'blue' }} size={compact ? 30 : 38} />
            <span className="sx-mp-school-pill">The Study Academy</span>
          </div>

          <div className="sx-mp-tile-fan">
            <div className="sx-mp-mini-tile is-math">
              <div className="sx-mp-mini-banner is-blue">
                <span className="sx-mp-mini-code">MTH-10A</span>
                <span className="sx-mp-mini-title">Math</span>
              </div>
              <div className="sx-mp-mini-body">
                <TeacherAvatar avatar="teacher-a" name="" size={22} />
                <div className="sx-mp-mini-lines">
                  <span className="sx-mp-mini-teacher">Teacher A</span>
                  <span className="sx-mp-mini-due">Due Friday</span>
                </div>
              </div>
            </div>

            <div className="sx-mp-mini-tile is-science">
              <div className="sx-mp-mini-banner is-orange">
                <span className="sx-mp-mini-code">SCI-10B</span>
                <span className="sx-mp-mini-title">Science</span>
              </div>
              <div className="sx-mp-mini-body">
                <TeacherAvatar avatar="teacher-b" name="" size={22} />
                <div className="sx-mp-mini-lines">
                  <span className="sx-mp-mini-teacher">Teacher B</span>
                </div>
              </div>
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
      <div className="sx-mp-diorama-solo">
        {/* Unit Circle object */}
        <span className="sx-mp-obj is-circle">
          <svg width={compact ? 26 : 36} height={compact ? 26 : 36} viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="13" stroke="#1D5FD6" strokeWidth="2.4" fill="#EFF6FF" />
            <line x1="6" y1="18" x2="30" y2="18" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="18" y1="6" x2="18" y2="30" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="18" y1="18" x2="29" y2="18" stroke="#279B8D" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="29" y1="18" x2="29" y2="11.5" stroke="#E77A16" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="18" y1="18" x2="29" y2="11.5" stroke="#111318" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="29" cy="11.5" r="3" fill="#1D5FD6" stroke="#FFFFFF" strokeWidth="1.4" />
          </svg>
        </span>

        {/* Saturn Orbit object */}
        <span className="sx-mp-obj is-orbit">
          <svg width={compact ? 26 : 36} height={compact ? 26 : 36} viewBox="0 0 36 36" fill="none">
            <ellipse cx="18" cy="18" rx="14.5" ry="5.5" transform="rotate(-22 18 18)" stroke="#F59E0B" strokeWidth="2.3" />
            <circle cx="18" cy="18" r="7.5" fill="#0D9488" />
            <path d="M5.5 22.8C9.8 23.6 26.2 17 30.5 13.2" stroke="#F59E0B" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="29" cy="11" r="2.3" fill="#38BDF8" />
          </svg>
        </span>

        {/* Beveled Die object */}
        <span className="sx-mp-obj is-dice">
          <svg width={compact ? 26 : 36} height={compact ? 26 : 36} viewBox="0 0 36 36" fill="none">
            <rect x="6" y="6" width="24" height="24" rx="6" fill="#7C3AED" stroke="#5B21B6" strokeWidth="2" />
            <circle cx="13" cy="13" r="2.2" fill="#FFFFFF" />
            <circle cx="23" cy="13" r="2.2" fill="#FFFFFF" />
            <circle cx="18" cy="18" r="2.2" fill="#FFFFFF" />
            <circle cx="13" cy="23" r="2.2" fill="#FFFFFF" />
            <circle cx="23" cy="23" r="2.2" fill="#FFFFFF" />
          </svg>
        </span>
      </div>
      {!compact && <span className="sx-mp-shelf-rail" />}
    </div>
  )
}
