import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocation } from 'wouter'
import { closeCreate, takePendingCreate, useCreateSheet } from './createSheetState'

const CreateSheet = lazy(() => import('./CreateSheet').then(mod => ({ default: mod.CreateSheet })))

/** Loads the Create pop-up the first time a door opens it, then keeps it so it can animate closed. */
export function CreateSheetHost() {
  const request = useCreateSheet()
  const [loaded, setLoaded] = useState(false)
  const [location] = useLocation()

  // Moving to another page (Back, a link, a tab) closes the pop-up, so it never sits over a page it
  // was not opened on, unless the move was made to open it there (an old Create link going Home).
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (last.current === location) return
    last.current = location
    if (!takePendingCreate(location)) closeCreate()
  }, [location])

  useEffect(() => {
    if (request) setLoaded(true)
  }, [request])

  if (!loaded) return null
  return (
    <Suspense fallback={null}>
      <CreateSheet request={request} />
    </Suspense>
  )
}
