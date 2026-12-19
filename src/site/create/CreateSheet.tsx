import { useEffect, useState } from 'react'
import { Sheet } from '../ui/sheet'
import { CREATE_PAGES, CreatePopup } from './CreatePopup'
import { closeCreate, type CreatePage, type CreateSheetRequest } from './createSheetState'
import './create.css'
import './createPopup.css'

/**
 * The Create pop-up: a centred box on a desk, a sheet from the bottom on a phone. It opens on Make Your Own Lesson,
 * or wherever the door that opened it asked, such as Connected AI from the activity button.
 */
export function CreateSheet({ request }: { request: CreateSheetRequest | null }) {
  const [page, setPage] = useState<CreatePage>('make')
  const [topic, setTopic] = useState('')
  // Each opening starts on the page it asked for, with the words its door brought.
  useEffect(() => {
    if (!request) return
    setPage(request.start)
    setTopic(request.topic)
  }, [request])

  return (
    <Sheet
      open={request !== null}
      onClose={closeCreate}
      title={CREATE_PAGES[page].title}
      description={CREATE_PAGES[page].line}
      testId="create-sheet"
    >
      {request && <CreatePopup page={page} onPage={setPage} topic={topic} onTopic={setTopic} />}
    </Sheet>
  )
}
