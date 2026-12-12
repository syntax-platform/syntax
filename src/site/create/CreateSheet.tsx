import { Sheet } from '../ui/sheet'
import { CONNECT_LEAD, CONNECT_TITLE, ConnectPanel } from './connect/ConnectPanel'
import { closeCreate, type CreateSheetRequest } from './createSheetState'
import { draftStore } from './drafts'
import { messageWriter } from './message'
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
      title={CONNECT_TITLE}
      description={CONNECT_LEAD}
      testId="create-sheet"
    >
      {request && (
        <ConnectPanel
          topic={request.topic}
          writer={messageWriter}
          store={draftStore}
          onNavigate={onNavigate}
          onDone={closeCreate}
        />
      )}
    </Sheet>
  )
}
