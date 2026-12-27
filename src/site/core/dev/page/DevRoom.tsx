import { lazy, Suspense, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'wouter'
import { useAuthActions } from '../../auth/clerkAuth'
import { takeOpenState } from '../devHome'
import { changeDoor, enterDev, leaveDev, useDevDoor } from './devDoor'
import { devPlace } from './devPlace'
import './devRoom.css'

const DevPage = lazy(() => import('./DevPage'))

/**
 * What every page of Dev has, whoever is signed in: Ctrl and the full stop, which opens the Dev page and leaves it again,
 * the state an address asks for, and one press back to Dev from whatever was opened there. At its own addresses, the page.
 */
export default function DevRoom() {
  const [path, navigate] = useLocation()
  const place = devPlace(path)
  const inside = place !== null
  const { away } = useDevDoor()
  const { signOut } = useAuthActions()
  // A card of the pretend chat runs Syntax in a frame of its own.
  const framed = window.top !== window
  const leave = useCallback(() => leaveDev(navigate), [navigate])
  const enter = useCallback(() => enterDev(navigate), [navigate])

  useEffect(() => {
    // Asked for by the address (`/?state=library-full`), or while a real account was in use: this page has Dev's own home
    // now, so it can open.
    const asked = takeOpenState() ?? new URLSearchParams(window.location.search).get('state')
    if (asked) void import('../devStates').then(mod => mod.openDevState(asked, signOut))
  }, [signOut])
  useEffect(() => {
    if (framed) return
    const toggle = () => (inside ? leave() : enter())
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key !== '.' || event.repeat) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('syntax-dev', toggle)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('syntax-dev', toggle)
    }
  }, [framed, inside, leave, enter])
  useEffect(() => {
    if (inside) changeDoor({ last: path })
  }, [inside, path])

  if (place) return <Suspense fallback={null}><DevPage path={path} place={place} onNavigate={navigate} onLeave={leave} /></Suspense>
  if (framed || !(away || path.startsWith('/dev/'))) return null
  return createPortal(
    <button type="button" className="dv-tab" title="Back to Dev (Ctrl .)" aria-label="Back to Dev" data-syntax-dev-layer="true" data-testid="dev-back" onClick={enter}>Dev</button>,
    document.body,
  )
}
