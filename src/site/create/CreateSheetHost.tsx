import { lazy, Suspense, useEffect, useState } from 'react'
import { useCreateSheet } from './createSheetState'

const CreateSheet = lazy(() => import('./CreateSheet').then(mod => ({ default: mod.CreateSheet })))

/** Loads the Create pop-up the first time a door opens it, then keeps it so it can animate closed. */
export function CreateSheetHost({ onNavigate }: { onNavigate: (path: string) => void }) {
  const request = useCreateSheet()
  const [loaded, setLoaded] = useState(false)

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
