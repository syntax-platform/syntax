import { useMemo } from 'react'
import { CircleCheck, Trash2 } from 'lucide-react'
import { resolveSharedCourseCoverStyle } from '../components/courseColors'
import { CourseFace } from '../courseRow/CourseFace'
import { countOf, SelectAction, SelectBar } from '../courseRow/SelectBar'
import { SelectMark } from '../courseRow/SelectMark'
import { useSelecting } from '../courseRow/useSelecting'
import { logInfo } from '../core/log'
import { notify } from '../notice/notify'
import type { Draft, DraftStore } from './contract'
import { draftTitle, draftWaiting } from './draftText'
import './madeList.css'

/** The courses made on this device, under the way to make a new one. Nothing shows until there is one. */
export function YourCoursesScreen({ drafts, store, onNavigate }: { drafts: Draft[]; store: DraftStore; onNavigate: (path: string) => void }) {
  const ids = useMemo(() => drafts.map(draft => draft.id), [drafts])
  const selecting = useSelecting(ids)
  if (drafts.length === 0) return null

  const remove = (gone: readonly string[]) => {
    const who = gone.length === 1 ? draftTitle(drafts.find(draft => draft.id === gone[0])!) : countOf(gone.length)
    const undos = gone.map(id => store.remove(id).undo)
    selecting.stop()
    logInfo('create', 'create.draft_removed', `Deleted ${who}.`, { ids: [...gone] })
    notify(`${who} deleted.`, { source: 'create', long: true, action: { label: 'Undo', onPress: () => undos.reverse().forEach(undo => undo()) } })
  }

  return (
    <section data-testid="create-courses" data-selecting={selecting.on || undefined} aria-labelledby="create-yours-title">
      <header className="sx-made-head">
        <h2 id="create-yours-title">Your Courses</h2>
        {!selecting.on && (
          <button type="button" className="sx-made-select" aria-label="Select Courses" data-testid="create-select" onClick={selecting.start}>
            <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </header>
      <ul className="sx-made-list" role="list">
        {drafts.map(draft => {
          const name = draftTitle(draft)
          const id = draft.course?.id ?? draft.id
          const { hue, art } = resolveSharedCourseCoverStyle(id)
          const picked = selecting.has(draft.id)
          return (
            <li key={draft.id} className="sx-crow" data-picked={picked || undefined}>
              <button
                type="button"
                className="sx-crow-press"
                aria-pressed={selecting.on ? picked : undefined}
                data-testid="create-course-card"
                onClick={event => (selecting.on ? selecting.toggle(draft.id, event.shiftKey) : onNavigate(`/create/course/${encodeURIComponent(draft.id)}`))}
              >
                <CourseFace cover={{ id, name, hue, art }} name={name} line={draftWaiting(draft)} />
              </button>
              <SelectMark picked={picked} onToggle={through => selecting.toggle(draft.id, through)} testId={`create-select-${draft.id}`} />
            </li>
          )
        })}
      </ul>
      <SelectBar selecting={selecting} total={drafts.length}>
        <SelectAction icon={<Trash2 size={17} strokeWidth={2.1} aria-hidden="true" />} danger disabled={selecting.chosen.length === 0} testId="create-delete" onPress={() => remove(selecting.chosen)}>Delete</SelectAction>
      </SelectBar>
    </section>
  )
}
