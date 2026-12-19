import { useState } from 'react'
import { ChevronDown, Undo2 } from 'lucide-react'
import { AiMark } from './AiMark'
import { whenWords } from './names'
import { placeWords } from './stepWords'
import type { AiJob, Place } from './types'

/** A long job shows its latest few steps first. */
const FIRST_STEPS = 4

export interface JobViewProps {
  job: AiJob
  /** The newest job is open; the others are one line until pressed. */
  startsOpen: boolean
  onOpenPlace: (place: Place) => void
  onUndo: (job: AiJob) => void
}

/** One AI job: who, on what, each change it made, and one way to take the whole job back. */
export function JobView({ job, startsOpen, onOpenPlace, onUndo }: JobViewProps) {
  const [open, setOpen] = useState(startsOpen)
  const [all, setAll] = useState(false)
  const working = job.state === 'working'
  const steps = all ? job.steps : job.steps.slice(0, FIRST_STEPS)
  const hidden = job.steps.length - steps.length
  return (
    <li className="sx-ai-job" data-state={job.state} data-testid={`ai-job-${job.id}`}>
      <button type="button" className="sx-ai-job-head" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <AiMark name={job.aiName} size={36} live={working} />
        <span className="sx-ai-words">
          <span className="sx-ai-title">{job.aiName}</span>
          <span className="sx-ai-meta">{headline(job)}</span>
        </span>
        <ChevronDown className="sx-ai-chevron" size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="sx-ai-job-body">
          {working && job.line && (
            <p className="sx-ai-now" role="status">
              {job.line}
            </p>
          )}
          <ol className="sx-ai-steps">
            {steps.map(step => (
              <li key={step.id}>
                <button type="button" className="sx-ai-step" onClick={() => onOpenPlace(step.place)}>
                  <span className="sx-ai-step-words">{step.words}</span>
                  <span className="sx-ai-meta">
                    {placeWords(step.place)}
                    {working && `, ${whenWords(step.at).toLowerCase()}`}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {(hidden > 0 || (job.canUndo && !job.undone)) && (
            <div className="sx-ai-job-actions">
              {hidden > 0 && (
                <button type="button" className="sx-ai-text-btn" onClick={() => setAll(true)}>
                  Show All {job.steps.length}
                </button>
              )}
              {job.canUndo && !job.undone && (
                <button type="button" className="sx-ai-text-btn" data-testid="ai-undo-job" onClick={() => onUndo(job)}>
                  <Undo2 size={15} strokeWidth={2} aria-hidden="true" />
                  Undo All
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function headline(job: AiJob): string {
  const course = job.steps[0]?.place.courseName ?? 'your course'
  if (job.undone) return `Undone in ${course}`
  if (job.state === 'working') return `Working on ${course}`
  if (job.state === 'stopped') return `Stopped partway in ${course}, ${whenWords(job.lastAt).toLowerCase()}`
  return `Changed ${course}, ${whenWords(job.lastAt).toLowerCase()}`
}
