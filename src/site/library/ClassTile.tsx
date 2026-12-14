import { useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Archive, BadgeCheck, MoreHorizontal, Pin, PinOff, RotateCcw, Trash2, Users } from 'lucide-react'
import { courseColorVars } from '../ui/card'
import { PressFace, PressName } from '../ui/key'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import type { ClassDoc, School } from './shelf/model'
import type { Standing } from './shelf/rules'
import { SchoolCrest } from './shelf/schoolCatalog'

export interface ClassTileProps {
  doc: ClassDoc
  school: School | null
  standing: Standing
  liveLine: string
  pinned: boolean
  past: boolean
  href: string
  onOpen: () => void
  onTogglePin: () => void
  onWhoMadeThis: () => void
  onTogglePast: () => void
  onLeaveClass: () => void
}

/**
 * Raised 3D tile for a school class, built on Home's exact PressFace material (6px bottom edge,
 * pointer tilt, shade and glint). Includes a 3D three-dots menu for Pin, Who Made This, Past
 * Classes, and Leave Class.
 */
export function ClassTile({
  doc,
  school,
  standing,
  liveLine,
  pinned,
  past,
  href,
  onOpen,
  onTogglePin,
  onWhoMadeThis,
  onTogglePast,
  onLeaveClass,
}: ClassTileProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const hue = doc.colour ?? school?.colour ?? 'blue'

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpen()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== ' ') return
    event.preventDefault()
    onOpen()
  }

  const ariaLabel = `${doc.name}${doc.teacher ? `, ${doc.teacher}` : ''}${school ? `, ${school.name}` : ''}. ${liveLine}.`

  return (
    <div className={`sx-class-tile-wrap${past ? ' is-past' : ''}`} data-testid={`class-tile-wrap-${doc.id}`}>
      <PressFace
        href={href}
        feel="ready"
        className="sx-class-tile"
        style={courseColorVars(hue) as CSSProperties}
        aria-label={ariaLabel}
        data-testid={`class-tile-${doc.id}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        <span className="sx-class-tile-bg" aria-hidden="true" />
        <span className="sx-class-tile-top">
          <span className="sx-class-tile-school">
            {school && (
              <span className="sx-class-tile-crest" aria-hidden="true">
                <SchoolCrest mark={school.mark} size={14} />
              </span>
            )}
            <span className="sx-class-tile-school-name">
              {school?.name ?? 'Made by You'}
            </span>
            {standing.kind === 'official' ? (
              <span className="sx-class-tile-standing" title={`Official · ${standing.by}`}>
                <BadgeCheck size={14} strokeWidth={2.4} aria-hidden="true" />
              </span>
            ) : (
              <span className="sx-class-tile-standing is-community" title="Community Class">
                <Users size={13} strokeWidth={2.2} aria-hidden="true" />
              </span>
            )}
          </span>
          {pinned && (
            <span className="sx-class-tile-pin-badge" aria-label="Pinned">
              <Pin size={12} strokeWidth={2.4} aria-hidden="true" />
            </span>
          )}
        </span>

        <span className="sx-class-tile-words">
          <span className="sx-class-tile-name">
            <PressName>{doc.name}</PressName>
          </span>
          <span className="sx-class-tile-teacher">
            {doc.teacher ?? doc.subject}
          </span>
          <span className="sx-class-tile-live">{liveLine}</span>
        </span>
      </PressFace>

      <div className="sx-class-tile-menu-host">
        <button
          ref={triggerRef}
          type="button"
          className="sx-class-tile-menu-btn"
          aria-label={`More options for ${doc.name}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          data-testid={`class-menu-btn-${doc.id}`}
          onClick={event => {
            event.stopPropagation()
            setMenuOpen(o => !o)
          }}
        >
          <MoreHorizontal size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>

        <MenuPanel
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          anchorRef={triggerRef}
          ariaLabel={`${doc.name} options`}
          align="end"
          testId={`class-menu-panel-${doc.id}`}
        >
          {!past && (
            <MenuItem
              icon={pinned ? <PinOff size={15} /> : <Pin size={15} />}
              onSelect={() => {
                setMenuOpen(false)
                onTogglePin()
              }}
            >
              {pinned ? 'Unpin Class' : 'Pin Class'}
            </MenuItem>
          )}
          <MenuItem
            icon={<Users size={15} />}
            onSelect={() => {
              setMenuOpen(false)
              onWhoMadeThis()
            }}
          >
            Who Made This
          </MenuItem>
          <MenuItem
            icon={past ? <RotateCcw size={15} /> : <Archive size={15} />}
            onSelect={() => {
              setMenuOpen(false)
              onTogglePast()
            }}
          >
            {past ? 'Move Back to Classes' : 'Move to Past Classes'}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={<Trash2 size={15} />}
            onSelect={() => {
              setMenuOpen(false)
              onLeaveClass()
            }}
          >
            Leave This Class
          </MenuItem>
        </MenuPanel>
      </div>
    </div>
  )
}
