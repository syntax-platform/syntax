import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { quietFocus } from '../ui/quietFocus'
import { MenuPanel, MenuRadioItem } from '../ui/menu'
import { numberOf, type Question } from './model'

export type Way = 'back' | 'next' | 'list'

/** The way from question to question of an assignment, and to one more. */
export function Questions({ all, now, arrived, onGo, onAdd }: {
  all: readonly Question[]
  now: Question
  /** How this question was come to, so the same key has the focus again. */
  arrived: Way | null
  onGo: (id: string, way: Way) => void
  onAdd: () => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLElement>(null)
  const list = useRef<HTMLButtonElement>(null)
  const at = all.findIndex(one => one.id === now.id)
  const back = all[at - 1], next = all[at + 1]
  useEffect(() => {
    if (!arrived) return
    const same = root.current?.querySelector<HTMLButtonElement>(`[data-way="${arrived}"]:not(:disabled)`)
    quietFocus(same ?? list.current)
  }, [arrived])
  return (
    <nav ref={root} className="sx-asg-ways" aria-label="Questions">
      {all.length > 1 && (
        <>
          <button type="button" className="sx-asg-way" data-way="back" aria-label="The question before" title="The question before" disabled={!back} data-testid="question-back" onClick={() => back && onGo(back.id, 'back')}><ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" /></button>
          <div className="sx-asg-menu">
            <button ref={list} type="button" className="sx-asg-way" data-way="list" aria-haspopup="menu" aria-expanded={open} data-testid="question-list" onClick={() => setOpen(on => !on)}>
              <span>Question {numberOf(now)}</span><ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <MenuPanel open={open} onClose={() => setOpen(false)} ariaLabel="Questions" align="start" anchorRef={list}>
              {all.map(one => <MenuRadioItem key={one.id} checked={one.id === now.id} onSelect={() => { setOpen(false); if (one.id !== now.id) onGo(one.id, 'list') }}>Question {numberOf(one)}</MenuRadioItem>)}
            </MenuPanel>
          </div>
          <button type="button" className="sx-asg-way" data-way="next" aria-label="The next question" title="The next question" disabled={!next} data-testid="question-next" onClick={() => next && onGo(next.id, 'next')}><ChevronRight size={22} strokeWidth={2.2} aria-hidden="true" /></button>
        </>
      )}
      <button type="button" className="sx-asg-way sx-asg-way-add" aria-label="Add a question to this assignment" data-testid="question-add" onClick={onAdd}><Plus size={20} strokeWidth={2.2} aria-hidden="true" /><span>{all.length > 1 ? 'Add' : 'Add a Question'}</span></button>
    </nav>
  )
}
