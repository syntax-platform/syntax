import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuthActions } from '../auth/clerkAuth'
import { takeOpenState } from './devHome'
import { toggleDevStatesMenu, useDevStatesPanel } from './devStatesMenu'

// The list brings every lesson type with it, so it waits until the panel is opened: Dev loads like the real site.
const DevStatesList = lazy(() => import('./DevStatesList'))

/**
 * The States panel, on every Dev page (SiteApp loads it only where there is a Dev home, so never on Beta or the public
 * site). It opens from the menu's States row, or with Ctrl and the full stop, and stays open from state to state until
 * its X is pressed (N161).
 */
export default function DevStatePanel() {
  const { open } = useDevStatesPanel()
  const { signOut } = useAuthActions()
  // Open when the page loaded, so it carried over from the last state: it neither rises in again nor takes the focus.
  const [carried, setCarried] = useState(open)
  useEffect(() => {
    if (!open) setCarried(false)
  }, [open])
  useEffect(() => {
    // Asked for by the address (`/?state=library-full`), or while a real account was in use: this page has Dev's own home
    // now, so it can open.
    const asked = takeOpenState() ?? new URLSearchParams(window.location.search).get('state')
    if (asked) void import('./devStates').then(mod => mod.openDevState(asked, signOut))
  }, [signOut])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key !== '.') return
      event.preventDefault()
      toggleDevStatesMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  if (!open || typeof document === 'undefined') return null
  return createPortal(<Suspense fallback={null}><DevStatesList carried={carried} /></Suspense>, document.body)
}
