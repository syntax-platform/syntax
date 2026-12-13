import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { closeCreate, useCreateSheet } from './createSheetState'

const CreateSheet = lazy(() => import('./CreateSheet').then(mod => ({ default: mod.CreateSheet })))
// TRIAL: ?createPreview=connected shows what Create becomes once an AI is connected.
const CreateSpace = lazy(() => import('./space/CreateSpace').then(mod => ({ default: mod.CreateSpace })))
const connected = typeof location !== 'undefined' && new URLSearchParams(location.search).get('createPreview') === 'connected'

/** Loads the Create pop-up the first time a door opens it, then keeps it so it can animate closed. */
export function CreateSheetHost() {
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
      {connected ? <CreateSpace request={request} /> : <CreateSheet request={request} />}
    </Suspense>
  )
}
