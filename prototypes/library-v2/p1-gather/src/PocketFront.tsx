import { Check, MoreHorizontal, Users } from 'lucide-react'
import { HUE_HEX, type ClassDef, type SchoolDef } from './dataset'
import { PixelSchoolMark } from './pixelMarks'

export interface PocketFrontProps {
  /** Null means this is the plain uncoloured "Other Courses" pocket. */
  cls: ClassDef | null
  school: SchoolDef | null
  otherCount?: number
  dark: boolean
  hovered: boolean
  onHoverChange: (hovered: boolean) => void
  onOpen: () => void
  onMenuAction?: (action: string) => void
}

/**
 * Class Pocket Front built to look-1.md Section 4:
 * - No notch cut in the front (9.2); a crisp 1.5px lip of light along the top marks the sleeve edge.
 * - Lower 60% of the pocket height, corner 22, 6px darker lower side.
 * - Bottom-aligned typography: school shield (20px) + class (20/600) + standing symbol (16px),
 *   teacher (14/400 at 88% white), 1px hairline at 22% white, live line (14/500, day never truncated).
 * - Update and three-dots: 32px round glass buttons, 12px from front's top-right, 6px apart.
 */
export function PocketFront({
  cls,
  school,
  otherCount = 0,
  dark,
  hovered,
  onHoverChange,
  onOpen,
  onMenuAction,
}: PocketFrontProps) {
  const isOther = cls === null
  const colorPair = cls ? HUE_HEX[cls.hue] : HUE_HEX.neutral

  // Split live line into title + day so the title truncates with "..." while the day NEVER truncates!
  const splitLive = (line: string): { head: string; day: string | null } => {
    const idx = line.lastIndexOf(', ')
    if (idx > 0) {
      return { head: line.slice(0, idx), day: line.slice(idx) }
    }
    return { head: line, day: null }
  }

  const live = cls ? splitLive(cls.liveLine) : null

  return (
    <div
      className={`pg-pocket-front${isOther ? ' is-other' : ''}${hovered ? ' is-hovered' : ''}`}
      style={
        isOther
          ? undefined
          : ({
              ['--class-l' as string]: colorPair.light,
              ['--class-d' as string]: colorPair.dark,
            } as React.CSSProperties)
      }
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      aria-label={
        isOther
          ? `Other Courses, ${otherCount} ${otherCount === 1 ? 'course' : 'courses'}`
          : `${cls.name}, ${cls.teacher}, ${school?.name ?? ''}, ${cls.official ? 'official' : 'unofficial'}. Next: ${cls.liveLine}`
      }
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
    >
      <div className="pg-pocket-face">
        {/* Top-right 32px round glass controls, 12px from top-right, under the fanned cards */}
        {!isOther && (
          <div className="pg-pocket-top-actions">
            {cls.hasUpdate && (
              <button
                type="button"
                className="pg-pocket-update-btn"
                onClick={e => {
                  e.stopPropagation()
                  onMenuAction?.(`Updated ${cls.name}`)
                }}
              >
                Update
              </button>
            )}
            <button
              type="button"
              className="pg-pocket-dots"
              aria-label={`More options for ${cls.name}`}
              onClick={e => {
                e.stopPropagation()
                onMenuAction?.(`${cls.name}: Pin to Top, Class Settings, Move to Past Classes`)
              }}
            >
              <MoreHorizontal size={16} strokeWidth={2.2} />
            </button>
          </div>
        )}

        {/* Bottom-aligned sleeve copy */}
        <div className="pg-pocket-content">
          {isOther ? (
            <>
              <div className="pg-pocket-name-row">
                <span className="pg-pocket-name">Other Courses</span>
              </div>
              <div className="pg-pocket-hairline" aria-hidden="true" />
              <div className="pg-pocket-live">
                <span>
                  {otherCount} {otherCount === 1 ? 'Course' : 'Courses'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="pg-pocket-name-row">
                {school && (
                  <PixelSchoolMark kind={school.mark} size={20} onColor={true} dark={dark} />
                )}
                <span className="pg-pocket-name">{cls.name}</span>
                <span
                  className="pg-pocket-standing"
                  title={
                    cls.official
                      ? `Official. Agreed by ${school?.name ?? 'School'}.`
                      : `Unofficial. Made by ${cls.maker}.`
                  }
                >
                  {cls.official ? (
                    <Check size={11} strokeWidth={2.8} aria-hidden="true" />
                  ) : (
                    <Users size={11} strokeWidth={2.2} aria-hidden="true" />
                  )}
                </span>
              </div>

              <div className="pg-pocket-teacher">{cls.teacher}</div>
              <div className="pg-pocket-hairline" aria-hidden="true" />

              <div className="pg-pocket-live">
                <span className="pg-pocket-live-head">{live?.head}</span>
                {live?.day && <span className="pg-pocket-live-day">{live.day}</span>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
