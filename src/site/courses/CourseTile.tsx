import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowUpRight, Check, MoreHorizontal, Trash2 } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { CourseCoverHue } from '../library/libraryModel'
import { useColorMode } from '../core/theme/colorMode'
import { MenuItem, MenuPanel } from '../ui/menu'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import './courseTile.css'

export interface CourseTileProps {
  id: string
  name: string
  hue: CourseCoverHue
  /** Steps finished, and steps in all. */
  done: number
  total: number
  onOpen: () => void
  /** Optional quick remove action shown in a three-dot management menu on Installed/Library. */
  onRemove?: () => void
  /** Something small at the right, such as an extension's badge. */
  extra?: ReactNode
  testId?: string
}

/**
 * A lesson as one raised 3D button: its pixel artwork, its name, and visual progress.
 * Optionally hosts a compact three-dot menu so learners can manage installed lessons in place.
 */
export function CourseTile({
  id,
  name,
  hue,
  done,
  total,
  onOpen,
  onRemove,
  extra,
  testId = 'course-tile',
}: CourseTileProps) {
  const { resolved } = useColorMode()
  const [menuOpen, setMenuOpen] = useState(false)
  const dotsRef = useRef<HTMLButtonElement>(null)
  const finished = total > 0 && done >= total
  const started = done > 0 && !finished
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  const pair = COURSE_HUE_LINE_COLORS[hue]

  const button = (
    <button
      type="button"
      className={`sx-key-choice sx-course-tile${finished ? ' is-finished' : ''}${onRemove ? ' has-manage' : ''}`}
      data-testid={testId}
      data-course-id={id}
      style={{ '--tile-hue-l': pair.light, '--tile-hue-d': pair.dark } as CSSProperties}
      onClick={onOpen}
    >
      <span className="sx-course-tile-thumb" aria-hidden="true">
        <PixelSceneCanvas
          scene={sceneIdForCourse(id)}
          hue={hue as SyntaxHue}
          dark={resolved === 'dark'}
          staticOnly={true}
          className="sx-course-tile-canvas"
        />
      </span>
      <span className="sx-course-tile-copy">
        <span className="sx-course-tile-name">{name}</span>
        <span className="sx-course-tile-meta-row">
          <span className={`sx-course-tile-meta${finished ? ' is-done' : ''}`}>
            {finished ? 'Completed' : started ? `${done} of ${total} Steps` : `${total} Steps`}
          </span>
          {started && (
            <span className="sx-course-tile-bar" aria-hidden="true">
              <span className="sx-course-tile-bar-fill" style={{ width: `${pct}%` }} />
            </span>
          )}
        </span>
      </span>
      {extra}
      {finished && (
        <span className="sx-course-tile-done" aria-label="Completed">
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </button>
  )

  if (!onRemove) return button

  return (
    <div className="sx-course-tile-wrap">
      {button}
      <div className="sx-course-tile-menu-host">
        <button
          ref={dotsRef}
          type="button"
          className="sx-course-tile-more"
          aria-label={`Manage ${name}`}
          aria-expanded={menuOpen}
          data-testid={`lesson-manage-${id}`}
          onClick={event => {
            event.stopPropagation()
            setMenuOpen(open => !open)
          }}
        >
          <MoreHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>

        {menuOpen && (
          <MenuPanel
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            anchorRef={dotsRef}
            ariaLabel={`Manage ${name}`}
            align="end"
            testId={`lesson-menu-${id}`}
          >
            <MenuItem
              icon={<ArrowUpRight size={15} strokeWidth={2} />}
              onSelect={() => {
                setMenuOpen(false)
                onOpen()
              }}
            >
              Open Lesson
            </MenuItem>
            <MenuItem
              icon={<Trash2 size={15} strokeWidth={2} />}
              danger={true}
              testId={`lesson-remove-${id}`}
              onSelect={() => {
                setMenuOpen(false)
                onRemove()
              }}
            >
              Remove From Installed
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </div>
  )
}
