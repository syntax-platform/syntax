import { useState } from 'react'
import { logInfo } from '../core/log'
import { openCreate } from '../create/createSheetState'
import { notify } from '../notice/notify'
import { ConfirmDialog } from '../ui/dialog'
import { undoJob, type AiState } from './aiStore'
import { JobView } from './JobView'
import { openPlace } from './openPlace'
import type { AiJob } from './types'

export interface ActivityPanelProps {
  state: AiState
  onNavigate: (path: string) => void
  onClose: () => void
}

/** What your AIs are doing and have done today. The same list on a desk and on a phone. */
export function ActivityPanel({ state, onNavigate, onClose }: ActivityPanelProps) {
  const { jobs, live } = state.activity
  const [asking, setAsking] = useState<AiJob | null>(null)
  const names = state.connections.status === 'ready' ? state.connections.list.map(item => item.name) : []

  async function undo(job: AiJob) {
    setAsking(null)
    const answer = await undoJob(job)
    if (!answer.ok) return void notify(answer.say, { tone: 'error', source: 'ai' })
    const { undone, kept } = answer.value
    if (kept.length) return void notify(kept[0]!, { tone: 'error', source: 'ai' })
    if (undone) notify(`${job.aiName}'s work is undone.`, { tone: 'success', source: 'ai' })
  }

  return (
    <div className="sx-ai-panel-inside">
      {!live && (
        <p className="sx-ai-note" role="status">
          The live view lost its connection. Trying again.
        </p>
      )}
      {jobs.length > 0 ? (
        <ul className="sx-ai-jobs">
          {jobs.map((job, index) => (
            <JobView
              key={job.id}
              job={job}
              startsOpen={index === 0 || job.state === 'working'}
              onOpenPlace={place => {
                onClose()
                void openPlace(place, onNavigate)
              }}
              onUndo={setAsking}
            />
          ))}
        </ul>
      ) : (
        <p className="sx-ai-empty">
          {names.length ? `Ask ${names[0]} to make or change a course, then watch it work here.` : 'No AI has worked on your courses today.'}
        </p>
      )}
      <button
        type="button"
        className="sx-ai-manage"
        onClick={() => {
          logInfo('ai', 'ai.connected_opened', 'Opened Connected AI from the activity panel.')
          onClose()
          openCreate('activity', '', 'connected')
        }}
      >
        Connected AI
      </button>
      <ConfirmDialog
        open={asking !== null}
        title={asking ? `Undo ${asking.aiName}'s Work?` : ''}
        body={asking ? undoWords(asking) : ''}
        confirmLabel="Undo All"
        confirmTone="danger"
        cancelLabel="Keep It"
        onConfirm={() => asking && void undo(asking)}
        onCancel={() => setAsking(null)}
        testId="ai-undo-confirm"
      />
    </div>
  )
}

function undoWords(job: AiJob): string {
  const course = job.steps[0]?.place.courseName ?? 'your course'
  if (job.steps.some(step => step.madeCourse)) return `${job.aiName} made ${course} in this job, so the whole course goes away.`
  const count = job.steps.length === 1 ? 'Its one change' : `All ${job.steps.length} of its changes`
  return `${count} to ${course} will be taken back. Your own changes stay.`
}
