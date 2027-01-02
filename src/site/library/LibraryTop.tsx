import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Ellipsis, LayoutGrid, Plus, Trash2 } from 'lucide-react'
import { MenuItem, MenuPanel } from '../ui/menu'

const ALL = 'All'
/** What people say, where a subject's own name is another word. */
const SAID: Record<string, string> = { Computing: 'Coding' }

/** The subjects of your courses over the list, and what can be done with all of them. */
export function LibraryTop({ subjects, active, onPick, showsAll, onShowAll, onRemove, onAdd }: {
  subjects: readonly string[]
  active: string | null
  onPick: (subject: string | null) => void
  showsAll: boolean
  onShowAll: () => void
  /** Starts choosing what to remove. Not given when there is nothing to. */
  onRemove?: () => void
  onAdd: () => void
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const tabs = [null, ...subjects]
  // The chosen one is brought in, with the next one beside it in sight.
  useEffect(() => {
    const row = line.current
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (row && tab) row.scrollTo?.({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
  }, [active])
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (tabs.indexOf(active) + step + tabs.length) % tabs.length
    onPick(tabs[next]!)
    line.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus({ preventScroll: true })
  }
  const choose = (then: () => void) => () => {
    setOpen(false)
    then()
  }
  return (
    <div className="sx-library-top">
      <div ref={line} className="sx-library-subjects" role={subjects.length ? 'tablist' : undefined} aria-label={subjects.length ? 'Subjects' : undefined} onKeyDown={onKeyDown}>
        {subjects.length > 0 && tabs.map(subject => (
          <button key={subject ?? ALL} type="button" role="tab" aria-selected={subject === active} tabIndex={subject === active ? 0 : -1} data-testid={`library-subject-${(subject ?? ALL).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} onClick={() => onPick(subject)}>
            {subject ? SAID[subject] ?? subject : ALL}
          </button>
        ))}
      </div>
      <button type="button" className="sx-library-tool" aria-label="Add a Course" data-testid="library-add" onClick={onAdd}>
        <Plus size={22} strokeWidth={2.1} aria-hidden="true" />
      </button>
      <div className="sx-library-more">
        <button ref={button} type="button" className="sx-library-tool" aria-label="More" aria-haspopup="menu" aria-expanded={open} data-testid="library-more" onClick={() => setOpen(!open)}>
          <Ellipsis size={22} strokeWidth={2.1} aria-hidden="true" />
        </button>
        <MenuPanel open={open} onClose={() => setOpen(false)} anchorRef={button} align="end" ariaLabel="Library" title="Library" testId="library-more-panel">
          <MenuItem icon={<LayoutGrid size={17} strokeWidth={2} />} ticked={showsAll} testId="library-show-all" onSelect={choose(onShowAll)}>Show All Courses</MenuItem>
          {onRemove && <MenuItem icon={<Trash2 size={17} strokeWidth={2} />} testId="library-remove" onSelect={choose(onRemove)}>Remove Courses</MenuItem>}
        </MenuPanel>
      </div>
    </div>
  )
}
