import { useEffect, useState } from 'react'
import { useAi } from '../ai/aiStore'
import { Sheet } from '../ui/sheet'
import { CreateMoreButton } from './CreateMoreButton'
import { CREATE_PAGES, CreatePopup } from './CreatePopup'
import { closeCreate, type CreatePage, type CreateSheetRequest } from './createSheetState'
import { readDevCreatePreset } from './space/createClient'
import { CreateSpace } from './space/CreateSpace'
import './create.css'
import './createPopup.css'

/**
 * The Create entry: before an AI is connected it opens the approved Make / Connect pop-up untouched.
 * Once an AI is connected (or in a connected/in-between state), it opens Create Space: a full layer
 * over Syntax on a desk, and a swipe-down sheet on a phone.
 */
export function CreateSheet({ request }: { request: CreateSheetRequest | null }) {
  const { connections } = useAi()
  const [page, setPage] = useState<CreatePage>('make')

  useEffect(() => {
    // Your AI is a tab of the Create space; with no AI yet, the pop-up shows how to connect one.
    if (request) setPage(request.start === 'ai' ? 'connect' : request.start)
  }, [request])

  const preset = readDevCreatePreset()
  const connected = connections.status === 'ready' && connections.list.length > 0
  const useSpace = connected || (preset !== null && preset !== 'none')

  if (useSpace) {
    return <CreateSpace request={request} />
  }

  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title={CREATE_PAGES[page].title}
      description={CREATE_PAGES[page].line}
      testId="create-sheet"
      resizes
      headActions={page === 'connect' ? <CreateMoreButton /> : undefined}
    >
      {request && <CreatePopup page={page} onPage={setPage} />}
    </Sheet>
  )
}
