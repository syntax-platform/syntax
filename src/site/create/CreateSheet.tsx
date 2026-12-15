import { useEffect, useState } from 'react'
import { Sheet } from '../ui/sheet'
import { CREATE_PAGE_LINES, CREATE_PAGE_TITLES, CreatePopup } from './CreatePopup'
import { closeCreate, type CreateSheetRequest } from './createSheetState'
import './create.css'
import './createPopup.css'

/**
 * The Create pop-up: a centred box on a desk, a sheet from the bottom on a phone. Before an AI is connected it is two
 * pages: Make Your Own Lesson, then the approved How to Connect Your AI.
 */
export function CreateSheet({ request }: { request: CreateSheetRequest | null }) {
  const [page, setPage] = useState<0 | 1>(0)
  // Each opening starts on the first page.
  useEffect(() => {
    if (request) setPage(0)
  }, [request])

  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title={CREATE_PAGE_TITLES[page]}
      description={CREATE_PAGE_LINES[page]}
      testId="create-sheet"
    >
      {request && <CreatePopup page={page} onPage={setPage} topic={request.topic} />}
    </Sheet>
  )
}
