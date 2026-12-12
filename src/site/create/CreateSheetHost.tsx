import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { closeCreate, useCreateSheet } from './createSheetState'

const CreateSheet = lazy(() => import('./CreateSheet').then(mod => ({ default: mod.CreateSheet })))

/** Loads the Create pop-up the first time a door opens it, then keeps it so it can animate closed. */
export function CreateSheetHost({ onNavigate }: { onNavigate: (path: string) => void }) {
  const request = useCreateSheet()
  const [loaded, setLoaded] = useState(false)
  const [location] = useLocation()

  // Moving to another page (Back, a link, a tab) closes the pop-up, so it never sits over a page it
  // was not opened on.
  useEffect(() => {
    closeCreate()
  }, [location])

  useEffect(() => {
    if (request) setLoaded(true)
  }, [request])

  if (!loaded) return null
  return (
    <Suspense fallback={null}>
      <CreateSheet request={request} onNavigate={onNavigate} />
    </Suspense>
  )
}
