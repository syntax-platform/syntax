import { Sheet } from '../ui/sheet'
import { closeCreate, type CreateSheetRequest } from './createSheetState'
import { draftStore } from './drafts'
import { messageWriter } from './message'
import { StartPanel } from './StartPanel'
import './create.css'

/** The Create pop-up: a centred box on a desk, a sheet from the bottom on a phone. */
export function CreateSheet({
  request,
  onNavigate,
}: {
  request: CreateSheetRequest | null
  onNavigate: (path: string) => void
}) {
  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title="Make a Course With Your AI"
      description="With the AI you already use. No sign in, nothing to install."
      testId="create-sheet"
    >
      {request && (
        <StartPanel
          topic={request.topic}
          writer={messageWriter}
          store={draftStore}
          onNavigate={onNavigate}
          onStarted={closeCreate}
        />
      )}
    </Sheet>
  )
}
