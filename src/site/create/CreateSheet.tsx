import { Sheet } from '../ui/sheet'
import { CONNECT_LEAD, CONNECT_TITLE, ConnectPanel } from './connect/ConnectPanel'
import { closeCreate, type CreateSheetRequest } from './createSheetState'
import './create.css'

/** The Create pop-up: a centred box on a desk, a sheet from the bottom on a phone. */
export function CreateSheet({ request }: { request: CreateSheetRequest | null }) {
  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title={CONNECT_TITLE}
      description={CONNECT_LEAD}
      testId="create-sheet"
    >
      {request && <ConnectPanel topic={request.topic} />}
    </Sheet>
  )
}
