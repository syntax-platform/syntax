// Dev-only door onto the flow, with a course for every kind of page and one long enough to scroll.
import { useState } from 'react'
import { logInfo } from '../../core/log'
import { CourseFlow } from './CourseFlow'
import { sampleDraft, type SampleId } from './samples'
import './flow.css'

const SAMPLES: { id: SampleId; label: string }[] = [
  { id: 'every', label: 'Every Kind' },
  { id: 'eighty', label: 'Eighty Pages' },
  { id: 'one', label: 'One Page' },
]

export function FlowDevPage() {
  const [which, setWhich] = useState<SampleId>('every')
  const [draft, setDraft] = useState(() => sampleDraft('every'))
  const [asked, setAsked] = useState(false)

  return (
    <div className="sx-flow-dev" data-testid="flow-dev">
      <div className="sx-flow-dev-switch" role="group" aria-label="Sample course">
        {SAMPLES.map(sample => (
          <button
            key={sample.id}
            type="button"
            className="sx-flow-quiet"
            aria-pressed={which === sample.id}
            data-testid={`flow-sample-${sample.id}`}
            onClick={() => {
              setWhich(sample.id)
              setDraft(sampleDraft(sample.id))
              setAsked(false)
            }}
          >
            {sample.label}
          </button>
        ))}
      </div>
      {asked ? (
        <p className="sx-flow-dev-note" role="status" data-testid="flow-dev-asked">
          The message for your AI is the next step. This sample only shows that the marks were sent on.
        </p>
      ) : null}
      <CourseFlow
        draft={draft}
        onChange={setDraft}
        onAddToLibrary={() => {
          setDraft(current => ({ ...current, libraryId: current.course?.id ?? current.id, changedAt: Date.now() }))
          logInfo('create', 'flow.dev_library', 'The sample added the course on this device.', { draftId: draft.id })
        }}
        onAskForChanges={() => {
          setAsked(true)
          logInfo('create', 'flow.dev_ask', 'The sample received the marked pages.', { draftId: draft.id })
        }}
      />
    </div>
  )
}
