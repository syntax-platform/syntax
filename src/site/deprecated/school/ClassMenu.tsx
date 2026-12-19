import { useRef, useState } from 'react'
import { Link2, LogOut, MoreHorizontal, Pencil, Pin } from 'lucide-react'
import { copyText } from '../../core/copyText'
import { MenuItem, MenuPanel } from '../../ui/menu'
import type { DemoClass } from '../../student/demoData'
import { leaveClass, togglePinClass, useStudentState } from '../../student/studentStore'
import { classLink } from './classFacts'
import { EditClassSheet } from './EditClassSheet'

/** The three dots of one class: pin, copy its link, edit, leave. The same menu wherever a class is shown. */
export function ClassMenu({ cls, onNotice, onLeft }: {
  cls: DemoClass
  onNotice?: (message: string) => void
  onLeft?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const dots = useRef<HTMLButtonElement>(null)
  const pinned = useStudentState().pinnedClassIds.includes(cls.id)

  const pick = (act: () => void) => () => {
    setOpen(false)
    act()
  }
  const copyLink = async () => {
    const result = await copyText(classLink(cls), 'school')
    onNotice?.(result === 'copied' ? `Copied the link to ${cls.name}` : 'The link was not copied. Open the class and copy its address instead.')
  }

  return (
    <div className="sx-class-menu">
      <button
        ref={dots}
        type="button"
        className="sx-class-dots"
        aria-label={`More for ${cls.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={`class-more-${cls.id}`}
        onClick={() => setOpen(on => !on)}
      >
        <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
      </button>
      <MenuPanel
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={dots}
        ariaLabel={`Actions for ${cls.name}`}
        testId={`class-menu-${cls.id}`}
      >
        {!cls.past && (
          <MenuItem
            icon={<Pin size={16} strokeWidth={2} />}
            testId={`class-pin-${cls.id}`}
            onSelect={pick(() => {
              togglePinClass(cls.id)
              onNotice?.(pinned ? `Unpinned ${cls.name}` : `${cls.name} now comes first`)
            })}
          >
            {pinned ? 'Unpin' : 'Pin to Front'}
          </MenuItem>
        )}
        <MenuItem icon={<Link2 size={16} strokeWidth={2} />} testId={`class-copy-link-${cls.id}`} onSelect={pick(() => void copyLink())}>
          Copy Class Link
        </MenuItem>
        {!cls.past && (
          <>
            <MenuItem icon={<Pencil size={16} strokeWidth={2} />} testId={`class-edit-${cls.id}`} onSelect={pick(() => setEditing(true))}>
              Edit Class
            </MenuItem>
            <MenuItem
              icon={<LogOut size={16} strokeWidth={2} />}
              testId={`class-leave-${cls.id}`}
              danger
              onSelect={pick(() => {
                leaveClass(cls.id)
                onNotice?.(`Left ${cls.name}. Your progress is kept.`)
                onLeft?.()
              })}
            >
              Leave Class
            </MenuItem>
          </>
        )}
      </MenuPanel>
      {!cls.past && <EditClassSheet cls={cls} open={editing} onClose={() => setEditing(false)} onSaved={onNotice} />}
    </div>
  )
}
