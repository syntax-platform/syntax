import { useCallback, useRef, useState } from 'react'
import { Ellipsis, PenLine, Trash2 } from 'lucide-react'
import { MenuItem, MenuPanel } from '../ui/menu'

/** What else can be done with an open course. */
export function CourseMenu({ name, mine, onChange, onRemove }: { name: string; mine: boolean; onChange: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <div className="sx-course-menu">
      <button
        ref={button}
        type="button"
        className="sx-course-menu-button"
        aria-label={`More for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="course-menu"
        onClick={() => setOpen(!open)}
      >
        <Ellipsis size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <MenuPanel open={open} onClose={close} anchorRef={button} align="end" ariaLabel={`More for ${name}`} title={name} testId="course-menu-panel">
        {mine && (
          <MenuItem icon={<PenLine size={16} strokeWidth={2} />} testId="course-change" onSelect={() => { close(); onChange() }}>
            Change in Create
          </MenuItem>
        )}
        <MenuItem icon={<Trash2 size={16} strokeWidth={2} />} danger testId="course-remove" onSelect={() => { close(); onRemove() }}>
          Remove From Library
        </MenuItem>
      </MenuPanel>
    </div>
  )
}
